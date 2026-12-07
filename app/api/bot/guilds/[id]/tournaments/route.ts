import {authorizeGuild} from "@/lib/bot-access";
import {prisma} from "@/lib/prisma";
import {createBracket,recordWinner,champion,type Bracket} from "@/lib/tournament-bracket";
import {NextResponse} from "next/server";
import {z} from "zod";
import {randomInt} from "node:crypto";
export const dynamic="force-dynamic";
type C={params:{id:string}};
const prefix=(id:string)=>"events:tournament:"+id+":";
const schema=z.discriminatedUnion("action",[z.object({action:z.literal("CREATE"),eventId:z.string().uuid()}),z.object({action:z.literal("RESULT"),eventId:z.string().uuid(),revision:z.number().int().min(1),round:z.number().int().min(0).max(4),match:z.number().int().min(0).max(15),winner:z.string().regex(/^\d{17,22}$/)})]);
type Saved={eventId:string;title:string;revision:number;createdAt:number;bracket:Bracket};
async function access(id:string){
 const a=await authorizeGuild(id,"events");if(!a.ok)return NextResponse.json({error:a.error},{status:a.status});
 const row=await prisma.setting.findUnique({where:{key:"modules:preferences:"+id}});
 if(row){try{if(row.category!=="GUILD_MODULE_PREFERENCES"||row.isPublic||!Array.isArray(JSON.parse(row.value).disabled)||JSON.parse(row.value).disabled.includes("events"))throw Error();}catch{return NextResponse.json({error:"Módulo de eventos desactivado o configuración inválida"},{status:403});}}
 return null;
}
export async function GET(_req:Request,{params}:C){
 const denied=await access(params.id);if(denied)return denied;
 const rows=await prisma.setting.findMany({where:{key:{startsWith:prefix(params.id)},category:"GUILD_TOURNAMENT",isPublic:false},take:100,orderBy:{updatedAt:"desc"},select:{value:true}});
 return NextResponse.json({tournaments:rows.flatMap(r=>{try{return [JSON.parse(r.value) as Saved];}catch{return [];}})},{headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(req:Request,{params}:C){
 const denied=await access(params.id);if(denied)return denied;
 if(![new URL(req.url).origin,"https://axyon.es","https://www.axyon.es"].includes(req.headers.get("origin")||""))return NextResponse.json({error:"Origen no permitido"},{status:403});
 const parsed=schema.safeParse(await req.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Solicitud inválida"},{status:400});const d=parsed.data;
 const key=prefix(params.id)+d.eventId;
 try{
 const saved=await prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))::text AS locked`;
  const pref=await tx.setting.findUnique({where:{key:"modules:preferences:"+params.id}});
  if(pref&&(pref.isPublic||pref.category!=="GUILD_MODULE_PREFERENCES"||JSON.parse(pref.value).disabled.includes("events")))throw Error("Módulo desactivado");
  const old=await tx.setting.findUnique({where:{key}});
  if(d.action==="CREATE"){
   if(old)throw Error("El torneo ya existe");
   const event=await tx.setting.findFirst({where:{key:"events:config:"+params.id+":"+d.eventId,category:"GUILD_EVENT",isPublic:false}});
   if(!event)throw Error("Evento no encontrado");const e=JSON.parse(event.value);
   if((e.kind||"EVENT")!=="EVENT"||!e.enabled||!Number.isFinite(e.startsAt)||e.startsAt>Date.now())throw Error("El evento debe estar activo y haber alcanzado su hora de inicio");
   const rows=await tx.setting.findMany({where:{key:{startsWith:"events:rsvp:"+params.id+":"+d.eventId+":"},category:"EVENT_RSVP",isPublic:false},take:5001,select:{value:true}});
   if(rows.length>5000)throw Error("Demasiadas respuestas para generar el cuadro");
   const players=Array.from(new Set(rows.flatMap(r=>{try{const v=JSON.parse(r.value);return v.eventId===d.eventId&&v.vote==="YES"&&typeof v.userId==="string"&&/^\d{17,22}$/.test(v.userId)?[v.userId]:[];}catch{return [];}})));
   if(players.length<2||players.length>32)throw Error("Se requieren entre 2 y 32 inscritos confirmados");
   for(let i=players.length-1;i>0;i--){const j=randomInt(i+1);[players[i],players[j]]=[players[j],players[i]];}
   const value:Saved={eventId:d.eventId,title:String(e.title).slice(0,100),revision:1,createdAt:Date.now(),bracket:createBracket(players)};
   await tx.setting.create({data:{key,value:JSON.stringify(value),category:"GUILD_TOURNAMENT",isPublic:false}});return value;
  }
  if(!old||old.category!=="GUILD_TOURNAMENT"||old.isPublic)throw Error("Torneo no encontrado");
  const value=JSON.parse(old.value) as Saved;if(value.revision!==d.revision)throw Error("El cuadro ha cambiado. Actualiza el panel");
  value.bracket=recordWinner(value.bracket,d.round,d.match,d.winner);value.revision++;
  await tx.setting.update({where:{key},data:{value:JSON.stringify(value)}});return value;
 });
 return NextResponse.json({tournament:saved,champion:champion(saved.bracket)});
 }catch(e){const allowed=["El torneo ya existe","Evento no encontrado","El evento debe estar activo y haber alcanzado su hora de inicio","Demasiadas respuestas para generar el cuadro","Se requieren entre 2 y 32 inscritos confirmados","Torneo no encontrado","El cuadro ha cambiado. Actualiza el panel","Partido no disponible o ganador inválido","Módulo desactivado"];const m=e instanceof Error?e.message:"";return NextResponse.json({error:allowed.includes(m)?m:"No se pudo confirmar la operación. Actualiza antes de repetir."},{status:409});}
}
