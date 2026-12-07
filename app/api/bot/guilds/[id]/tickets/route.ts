import {withBotChange} from "@/lib/bot-change-signal";
import { authorizeGuild } from "@/lib/bot-access";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

export const dynamic = "force-dynamic";
const snowflake = z.string().regex(/^\d{17,22}$/, "Introduce un ID válido de Discord");
const optionalUrl = z.union([z.string().url().max(2000).refine(v => v.startsWith("https://"), "Solo HTTPS"), z.literal("")]).optional();
const appearanceSchema=z.object({content:z.string().max(2000).default(""),placeholder:z.string().trim().min(1).max(150).default("Elige el tipo de ticket"),buttonStyle:z.enum(["Primary","Secondary","Success","Danger"]).default("Primary"),authorName:z.string().max(256).default(""),authorIcon:optionalUrl,footerIcon:optionalUrl,timestamp:z.boolean().default(false),titleUrl:optionalUrl,embedEnabled:z.boolean().default(true)}).default({});
const panelSchema = z.object({
  appearance:appearanceSchema,
  id: z.string().optional(),
  channelId: snowflake,
  title: z.string().trim().max(256),
  description: z.string().trim().max(4000),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  imageUrl: optionalUrl,
  thumbnailUrl: optionalUrl,
  footerText: z.string().max(2048).optional(),
  componentType: z.enum(["BUTTON", "SELECT"]),
});
const questionSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,70}$/),
  label: z.string().trim().min(1).max(45),
  placeholder: z.string().max(100).optional(),
  required: z.boolean().default(true),
  style: z.enum(["SHORT", "PARAGRAPH"]).default("SHORT"),
});
const categorySchema = z.object({
  id: z.string().optional(),
  panelId: z.string().nullable().optional(),
  name: z.string().trim().min(1).max(80),
  description: z.string().max(100).default(""),
  emoji: z.string().max(20).default("📩"),
  discordCategoryId: snowflake,
  supportRoleIds: z.array(snowflake).max(12).default([]),
  maxOpenPerUser: z.number().int().min(1).max(20).default(1),
  welcomeMessage: z.string().max(2000).default("¡Gracias por contactar con soporte!"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  formFields: z.array(questionSchema).max(5).default([]),
});

function invalid(error: z.ZodError) {
  return NextResponse.json({ error: "Comprueba los campos de la configuración", fields: error.flatten().fieldErrors }, { status: 400 });
}

async function allowed(guildId: string) {
  const access = await authorizeGuild(guildId,"tickets");
  if (!access.ok) return { error: NextResponse.json({ error: access.error }, { status: access.status }) };
  if (access.sharedPlan || access.user.role === "ADMIN") return {};
  const now = new Date();
  const entitlement = await prisma.botInstance.findFirst({
    where: {
      guildId,
      service: {
        userId: access.user.id,
        serviceType: "DISCORD_BOT",
        status: "ACTIVE",
        subscriptions: { some: { userId: access.user.id, status: { in: ["ACTIVE", "TRIALING"] }, currentPeriodStart: { lte: now }, currentPeriodEnd: { gt: now } } },
      },
    },
    select: { id: true },
  });
  return entitlement ? {} : { error: NextResponse.json({ error: "No tienes una suscripción de bot vigente para este servidor" }, { status: 403 }) };
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const check = await allowed(params.id);
  if (check.error) return check.error;
  try {
    const query=new URL(_req.url).searchParams;
    if(query.get("view")==="cases"){
      const parsed=z.object({page:z.coerce.number().int().min(1).max(1000).default(1),status:z.enum(["ALL","OPEN","CLAIMED","LOCKED","IN_PROGRESS","WAITING_CLIENT","CLOSED","DELETED"]).default("ALL"),priority:z.enum(["ALL","LOW","MEDIUM","HIGH","URGENT"]).default("ALL"),search:z.string().trim().max(100).default(""),staff:z.string().max(100).default("")}).safeParse(Object.fromEntries(query.entries()));
      if(!parsed.success)return invalid(parsed.error);
      const q=parsed.data;
      const number=/^#?\d{1,9}$/.test(q.search)?Number(q.search.replace("#","")):null;
      const where={guildId:params.id,...(q.status!=="ALL"?{status:q.status}:{}),...(q.priority!=="ALL"?{priority:q.priority}:{}),...(q.staff==="UNASSIGNED"?{assignedToId:null}:q.staff?{assignedTo:{discordId:q.staff}}:{}),...(q.search?{OR:[{id:{equals:q.search.replace(/^AXY-/i,""),mode:"insensitive" as const}},{creatorDiscordId:q.search},...(number!==null?[{ticketNumber:number}]:[])]}:{})};
      const [cases,total,staff]=await Promise.all([
        prisma.ticket.findMany({where,orderBy:[{createdAt:"desc"},{id:"desc"}],skip:(q.page-1)*25,take:25,select:{id:true,ticketNumber:true,channelId:true,creatorDiscordId:true,status:true,priority:true,createdAt:true,closedAt:true,category:{select:{name:true}},assignedTo:{select:{discordId:true}},transcript:{select:{id:true}}}}),
        prisma.ticket.count({where}),
        prisma.ticket.findMany({where:{guildId:params.id,assignedToId:{not:null}},distinct:["assignedToId"],take:100,select:{assignedTo:{select:{discordId:true}}}})
      ]);
      return NextResponse.json({cases,total,page:q.page,pageSize:25,staff:Array.from(new Set(staff.flatMap(s=>s.assignedTo?.discordId?[s.assignedTo.discordId]:[])))},{headers:{"Cache-Control":"private, no-store"}});
    }
    const [categories, panels, tickets] = await Promise.all([
      prisma.ticketCategory.findMany({ where: { guildId: params.id }, orderBy: { createdAt: "asc" } }),
      prisma.ticketPanel.findMany({ where: { guildId: params.id }, include: { categories: true }, orderBy: { createdAt: "asc" } }),
      prisma.ticket.findMany({ where: { guildId: params.id }, include: { category: true }, orderBy: { createdAt: "desc" }, take: 30 }),
    ]);
    const settings=await prisma.setting.findMany({where:{key:{in:panels.map(p=>"tickets:appearance:"+p.id)}}});
    const enriched=panels.map(p=>{const s=settings.find(v=>v.key==="tickets:appearance:"+p.id);let appearance={};try{if(s)appearance=JSON.parse(s.value)}catch{}return {...p,appearance};});
    const [ratingConfig,ratingRows]=await Promise.all([
      prisma.setting.findUnique({where:{key:'tickets:rating-config:'+params.id}}),
      prisma.setting.findMany({where:{key:{startsWith:'tickets:rating:'+params.id+':'},isPublic:false},orderBy:{updatedAt:'desc'},take:1000})
    ]);
    const ratings=ratingRows.flatMap(row=>{try{const r=JSON.parse(row.value);return Number.isInteger(r.score)&&r.score>=1&&r.score<=5?[{ticketId:String(r.ticketId),score:Number(r.score),at:Number(r.at)}]:[]}catch{return []}});
    const recent=await prisma.ticket.findMany({where:{guildId:params.id,createdAt:{gte:new Date(Date.now()-30*86400000)}},select:{id:true,createdAt:true,closedAt:true,status:true},orderBy:{createdAt:"desc"},take:1000});
    const prefixes=["first-response","assignment","resolution"] as const;
    const slaRows=await prisma.setting.findMany({where:{category:"TICKET_SLA",isPublic:false,key:{in:recent.flatMap(t=>prefixes.map(p=>"tickets:"+p+":"+params.id+":"+t.id))}},select:{key:true,value:true}});
    const lookup=new Map(slaRows.map(r=>[r.key,r.value]));
    const staff=new Map<string,{staffId:string;assigned:number;responded:number;resolved:number;responseTotal:number}>();
    const getStaff=(id:string)=>{let s=staff.get(id);if(!s){s={staffId:id,assigned:0,responded:0,resolved:0,responseTotal:0};staff.set(id,s)}return s;};
    const response:number[]=[],assignment:number[]=[],resolution:number[]=[];
    for(const t of recent){
      for(const p of prefixes){
        try{
          const r=JSON.parse(lookup.get("tickets:"+p+":"+params.id+":"+t.id)||"null");
          if(!r||r.ticketId!==t.id||!/^\d{17,22}$/.test(r.staffId)||!Number.isFinite(r.at)||r.at<t.createdAt.getTime())continue;
          const ms=r.at-t.createdAt.getTime();
          if(p==="first-response"){response.push(ms);const s=getStaff(r.staffId);s.responded++;s.responseTotal+=ms;}
          if(p==="assignment"){assignment.push(ms);getStaff(r.staffId).assigned++;}
          if(p==="resolution"&&t.status==="CLOSED"&&!r.byCreator&&!r.automatic)getStaff(r.staffId).resolved++;
        }catch{}
      }
      if(t.status==="CLOSED"&&t.closedAt&&t.closedAt>=t.createdAt)resolution.push(t.closedAt.getTime()-t.createdAt.getTime());
    }
    const avg=(a:number[])=>a.length?Math.round(a.reduce((s,n)=>s+n,0)/a.length):null;
    const sla={periodDays:30,total:recent.length,capped:recent.length===1000,firstResponseMs:avg(response),firstResponseCount:response.length,assignmentMs:avg(assignment),assignmentCount:assignment.length,resolutionMs:avg(resolution),resolutionCount:resolution.length,staff:Array.from(staff.values()).map(({responseTotal,...s})=>({...s,firstResponseMs:s.responded?Math.round(responseTotal/s.responded):null})).sort((a,b)=>b.responded-a.responded||b.resolved-a.resolved)};
    const routingRow=await prisma.setting.findUnique({where:{key:"tickets:routing:"+params.id}});
    const routingDefault={requireAvailable:false,enabled:false,staffIds:[],maxActive:5,replies:[]};
    let routing=routingDefault;
    if(routingRow?.category==="TICKET_ROUTING"&&!routingRow.isPublic){try{routing={...routingDefault,...JSON.parse(routingRow.value)}}catch{}}
    const slaConfigRow=await prisma.setting.findUnique({where:{key:"tickets:sla-config:"+params.id}});
    const slaDefaults={autoCloseEnabled:false,autoCloseHours:72,warningHours:24,enabled:false,channelId:"",responseMinutes:30,resolutionMinutes:1440,idleMinutes:120,hoursEnabled:false,timezone:"Europe/Madrid",days:[1,2,3,4,5],start:"09:00",end:"18:00",outsideMessage:"Estamos fuera de nuestro horario de atención. Te responderemos lo antes posible."};
    let slaConfig=slaDefaults;
    if(slaConfigRow?.category==="TICKET_SLA_CONFIG"&&!slaConfigRow.isPublic){try{slaConfig={...slaDefaults,...JSON.parse(slaConfigRow.value)}}catch{}}
    const links=await prisma.setting.findMany({where:{category:"TICKET_CONTINUATION",isPublic:false,key:{startsWith:"tickets:continuation:"+params.id+":"}},orderBy:{updatedAt:"desc"},take:100});
    const continuations=links.flatMap(row=>{try{const v=JSON.parse(row.value);return typeof v.previousId==="string"&&typeof v.ticketId==="string"&&row.key==="tickets:continuation:"+params.id+":"+v.previousId?[{previousId:v.previousId,ticketId:v.ticketId,at:v.at}]:[]}catch{return []}});
    const linkIds=Array.from(new Set(continuations.flatMap(x=>[x.previousId,x.ticketId])));
    const linkedTickets=await prisma.ticket.findMany({where:{guildId:params.id,id:{in:linkIds}},select:{id:true,ticketNumber:true,status:true}});
    const byId=new Map(linkedTickets.map(t=>[t.id,t]));
    const history=continuations.flatMap(x=>{const previous=byId.get(x.previousId),current=byId.get(x.ticketId);return previous&&current?[{previous,current,at:x.at}]:[]});
    const [aiRow,aiUsageRow]=await Promise.all([prisma.setting.findUnique({where:{key:"tickets:ai:"+params.id}}),prisma.setting.findUnique({where:{key:"tickets:ai-usage:"+params.id}})]);
    const aiDefaults={enabled:false,knowledge:"",conversationEnabled:false,dailyLimit:10,documents:[]};
    let ai=aiDefaults,aiUsage=0;
    try{if(aiRow?.category==="TICKET_AI"&&!aiRow.isPublic)ai={...aiDefaults,...JSON.parse(aiRow.value)}}catch{}
    try{if(aiUsageRow?.category==="TICKET_AI_USAGE"&&!aiUsageRow.isPublic){const v=JSON.parse(aiUsageRow.value);if(v.day===new Date().toISOString().slice(0,10))aiUsage=Number(v.count)||0}}catch{}
    return NextResponse.json({ success: true, categories, panels:enriched, tickets, ai,aiUsage,ratingEnabled:ratingConfig?.value==='true', ratings,sla,routing,slaConfig,history });
  } catch (error) {
    console.error("[Tickets] Error al cargar la configuración", error);
    return NextResponse.json({ error: "No se pudo cargar la configuración de tickets" }, { status: 500 });
  }
}

async function handlePOST(req: Request, { params }: { params: { id: string } }) {
  const check = await allowed(params.id);
  if (check.error) return check.error;
  const guildId = params.id;
  const body = await req.json().catch(() => null);
  if (!body || typeof body.action !== "string") return NextResponse.json({ error: "Acción inválida" }, { status: 400 });

  try {
    if(body.action==="SAVE_AI"){
      const p=z.object({enabled:z.boolean(),knowledge:z.string().max(12000),conversationEnabled:z.boolean(),dailyLimit:z.number().int().min(1).max(50),documents:z.array(z.object({title:z.string().trim().min(1).max(100),text:z.string().trim().min(1).max(6000)})).max(20).default([])}).safeParse(body.ai);
      if(!p.success)return invalid(p.error);
      if(p.data.conversationEnabled&&!p.data.enabled)return NextResponse.json({error:"Activa el copiloto antes de permitir resúmenes."},{status:400});
      const key="tickets:ai:"+guildId,value=JSON.stringify(p.data);
      await prisma.setting.upsert({where:{key},create:{key,value,category:"TICKET_AI",isPublic:false},update:{value,category:"TICKET_AI",isPublic:false}});
      return NextResponse.json({success:true,message:"Configuración de Axyon AI guardada."});
    }
    if(body.action==="SAVE_SLA"){
      const clock=z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
      const parsed=z.object({autoCloseEnabled:z.boolean().default(false),autoCloseHours:z.number().int().min(24).max(720).default(72),warningHours:z.number().int().min(1).max(168).default(24),enabled:z.boolean(),channelId:z.union([snowflake,z.literal("")]),responseMinutes:z.number().int().min(0).max(10080),resolutionMinutes:z.number().int().min(0).max(43200),idleMinutes:z.number().int().min(0).max(10080),hoursEnabled:z.boolean(),timezone:z.string().min(1).max(80).refine(v=>{try{new Intl.DateTimeFormat("en",{timeZone:v});return true}catch{return false}}),days:z.array(z.number().int().min(0).max(6)).min(1).max(7),start:clock,end:clock,outsideMessage:z.string().max(1800)}).safeParse(body.slaConfig);
      if(!parsed.success)return invalid(parsed.error);
      const d=parsed.data;
      if(d.enabled&&!d.channelId||d.hoursEnabled&&d.start>=d.end)return NextResponse.json({error:"Selecciona un canal de alertas y un horario válido dentro del mismo día."},{status:400});
      const key="tickets:sla-config:"+guildId,value=JSON.stringify({...d,days:Array.from(new Set(d.days))});
      await prisma.setting.upsert({where:{key},create:{key,value,category:"TICKET_SLA_CONFIG",isPublic:false},update:{value,category:"TICKET_SLA_CONFIG",isPublic:false}});
      return NextResponse.json({success:true,message:"Objetivos y horarios de soporte guardados."});
    }
    if(body.action==="SAVE_ROUTING"){
      const parsed=z.object({enabled:z.boolean(),staffIds:z.array(snowflake).max(20),requireAvailable:z.boolean().default(false),maxActive:z.number().int().min(1).max(50),replies:z.array(z.object({name:z.string().trim().min(1).max(60),text:z.string().trim().min(1).max(1800)})).max(25)}).safeParse(body.routing);
      if(!parsed.success)return invalid(parsed.error);
      const data=parsed.data;
      if(new Set(data.replies.map(r=>r.name.toLowerCase())).size!==data.replies.length)return NextResponse.json({error:"Los nombres de las respuestas deben ser únicos"},{status:400});
      const key="tickets:routing:"+guildId,value=JSON.stringify({...data,staffIds:Array.from(new Set(data.staffIds))});
      await prisma.setting.upsert({where:{key},create:{key,value,category:"TICKET_ROUTING",isPublic:false},update:{value,category:"TICKET_ROUTING",isPublic:false}});
      return NextResponse.json({success:true,message:"Configuración de asignación y respuestas guardada."});
    }
    if(body.action==='SAVE_RATING_CONFIG'){
      if(typeof body.enabled!=='boolean')return NextResponse.json({error:'Configuración inválida'},{status:400});
      const key='tickets:rating-config:'+guildId;
      const value=String(body.enabled);
      await prisma.setting.upsert({where:{key},create:{key,value,category:'TICKETS',isPublic:false},update:{value}});
      return NextResponse.json({success:true,message:'Configuración de valoraciones guardada.'});
    }
    if (body.action === "SAVE_PANEL") {
      const result = panelSchema.safeParse(body.panel);
      if (!result.success) return invalid(result.error);
      const { id, appearance, ...fields } = result.data;
      if(!appearance.embedEnabled&&!appearance.content.trim())return NextResponse.json({error:"Escribe un mensaje si desactivas el embed."},{status:400});
      if(appearance.embedEnabled&&!fields.title&&!fields.description&&!fields.imageUrl&&!fields.thumbnailUrl&&!fields.footerText&&!appearance.authorName)return NextResponse.json({error:"El embed no puede estar vacío."},{status:400});
      if(appearance.embedEnabled&&fields.title.length+fields.description.length+(fields.footerText||"").length+appearance.authorName.length>6000)return NextResponse.json({error:"El embed supera los 6000 caracteres."},{status:400});
      const data = { ...fields, imageUrl: fields.imageUrl || null, thumbnailUrl: fields.thumbnailUrl || null, footerText: fields.footerText || null };
      if (id) {
        const existing = await prisma.ticketPanel.findFirst({ where: { id, guildId } });
        if (!existing) return NextResponse.json({ error: "Panel no encontrado" }, { status: 404 });
        const panel = await prisma.$transaction(async tx=>{const p=await tx.ticketPanel.update({where:{id},data});const key="tickets:appearance:"+p.id;await tx.setting.upsert({where:{key},create:{key,value:JSON.stringify(appearance),category:"TICKETS",isPublic:false},update:{value:JSON.stringify(appearance),isPublic:false}});return p;});
        return NextResponse.json({ success: true, panel, message: "Panel guardado. El bot actualizará el embed en Discord." });
      }
      const panel=await prisma.$transaction(async tx=>{const p=await tx.ticketPanel.create({data:{guildId,...data}});await tx.setting.create({data:{key:"tickets:appearance:"+p.id,value:JSON.stringify(appearance),category:"TICKETS",isPublic:false}});return p;});
      return NextResponse.json({ success: true, panel, message: "Panel guardado. Se publicará cuando haya categorías asociadas." });
    }

    if (body.action === "DELETE_PANEL") {
      const id = String(body.panelId || "");
      const existing = await prisma.ticketPanel.findFirst({ where: { id, guildId } });
      if (!existing) return NextResponse.json({ error: "Panel no encontrado" }, { status: 404 });
      await prisma.ticketPanel.delete({ where: { id } });
      return NextResponse.json({ success: true, message: "Configuración eliminada. El mensaje antiguo en Discord debe retirarse manualmente." });
    }

    if (body.action === "SAVE_CATEGORY" || body.action === "CREATE_CATEGORY") {
      const raw = body.category ?? body;
      const input = {
        name: raw.name,
        emoji: raw.emoji || "📩",
        description: raw.description || "",
        discordCategoryId: raw.discordCategoryId,
        panelId: raw.panelId || null,
        supportRoleIds: typeof raw.supportRoleIds === "string" ? raw.supportRoleIds.split(",").map((s: string) => s.trim()).filter(Boolean) : raw.supportRoleIds || [],
        maxOpenPerUser: Number(raw.maxOpenPerUser ?? 1),
        welcomeMessage: raw.welcomeMessage || "¡Gracias por contactar con soporte!",
        priority: raw.priority || "MEDIUM",
        formFields: raw.formFields || [],
        ...(raw.id ? { id: raw.id } : {}),
      };
      const result = categorySchema.safeParse(input);
      if (!result.success) return invalid(result.error);
      const { id, ...data } = result.data;
      if (data.panelId && !await prisma.ticketPanel.findFirst({ where: { id: data.panelId, guildId } })) {
        return NextResponse.json({ error: "El panel no pertenece a este servidor" }, { status: 400 });
      }
      if (id) {
        const current = await prisma.ticketCategory.findFirst({ where: { id, guildId } });
        if (!current) return NextResponse.json({ error: "Categoría no encontrada" }, { status: 404 });
        const category = await prisma.ticketCategory.update({ where: { id }, data });
        return NextResponse.json({ success: true, category });
      }
      const category = await prisma.ticketCategory.create({ data: { guildId, ...data } });
      return NextResponse.json({ success: true, category });
    }

    if (body.action === "DELETE_CATEGORY") {
      const id = String(body.categoryId || "");
      const category = await prisma.ticketCategory.findFirst({ where: { id, guildId }, select: { id: true, tickets: { select: { id: true }, take: 1 } } });
      if (!category) return NextResponse.json({ error: "Categoría no encontrada" }, { status: 404 });
      if (category.tickets.length) return NextResponse.json({ error: "No puedes eliminar una categoría con tickets históricos. Edítala en su lugar." }, { status: 409 });
      await prisma.ticketCategory.delete({ where: { id } });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Acción desconocida" }, { status: 400 });
  } catch (error) {
    console.error("[Tickets] No se pudo guardar la configuración", error);
    return NextResponse.json({ error: "No se pudieron guardar los cambios" }, { status: 500 });
  }
}

export const POST=withBotChange("tickets",handlePOST);
