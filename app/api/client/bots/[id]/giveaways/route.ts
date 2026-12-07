import {signalBotChange} from "@/lib/bot-change-signal";
import {NextResponse} from "next/server";
import {z} from "zod";
import {randomUUID} from "node:crypto";
import {prisma} from "@/lib/prisma";
import {getCurrentUser} from "@/lib/auth";
import {authorizeGuild} from "@/lib/bot-access";
import {licensedBot} from "@/lib/licensed-bot";
import {encryptSecret,encryptionKeyReady} from "@/lib/crypto";
export const dynamic="force-dynamic";
const snow=z.string().regex(/^\d{17,22}$/);
const prize=z.object({label:z.string().trim().min(1).max(100),mode:z.enum(["MANUAL","TEXT","STOCK"]),text:z.string().max(1500).optional(),sourceId:z.string().max(100).optional(),productKey:z.string().max(200).optional(),quantity:z.number().int().min(1).max(10).default(1),deliveryTemplate:z.string().trim().max(1500).optional(),unitPrice:z.number().nonnegative().max(1e8).optional(),currency:z.enum(["EUR","USD","GBP","MXN","ARS","BRL","COP","CLP","CAD","AUD"]).default("EUR")});
const imageUrl=z.string().trim().max(2048).refine(s=>{if(!s)return true;try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password;}catch{return false;}},{message:"Introduce una URL HTTPS válida."});
const schema=z.object({bannerUrl:imageUrl.default(""),thumbnailUrl:imageUrl.default(""),footerIconUrl:imageUrl.default(""),requestId:z.string().uuid().optional(),title:z.string().trim().min(3).max(120),description:z.string().trim().max(1500),channelId:snow,minAccountDays:z.number().int().min(0).max(3650).default(0),minMemberDays:z.number().int().min(0).max(3650).default(0),requiredRoleId:z.union([snow,z.literal("")]).optional(),pingRoleId:z.union([snow,z.literal("")]).optional(),color:z.string().regex(/^#[0-9a-fA-F]{6}$/),buttonLabel:z.string().trim().min(1).max(60),duration:z.number().int().min(1).max(43200),footer:z.string().trim().max(200).default("Axyon"),author:z.string().trim().max(100).default(""),logoPosition:z.enum(["NONE","LEFT","RIGHT"]).default("RIGHT"),showTimestamp:z.boolean().default(false),showFooterCount:z.boolean().default(true),insufficientPolicy:z.enum(["UNIQUE","MULTIPLE","EXTEND","CANCEL"]).default("UNIQUE"),minimumParticipants:z.number().int().min(1).max(10000).default(1),extensionMinutes:z.number().int().min(1).max(10080).default(60),maxExtensions:z.number().int().min(1).max(5).default(1),prizes:z.array(prize).min(1).max(20)});
async function access(id:string){
 const u=await getCurrentUser();if(!u)return null;
 const bot=await prisma.botInstance.findFirst({where:{id,service:{userId:u.id,serviceType:"DISCORD_BOT",status:"ACTIVE"}}});
 if(!bot?.guildId)return null;
 const authorization=await authorizeGuild(bot.guildId,"giveaways");if(!authorization.ok)return null;
 const licensed=await licensedBot(bot.guildId,u.id);if(licensed?.id!==id)return null;
 return {bot,u,guildId:bot.guildId,sharedPlan:authorization.sharedPlan};
}
const prefix=(id:string)=>"web-giveaway:"+id+":";
function publicRecord(v:any){return {id:v.id,title:v.title,description:v.description,bannerUrl:v.bannerUrl||"",thumbnailUrl:v.thumbnailUrl||"",footerIconUrl:v.footerIconUrl||"",footer:v.footer||"",author:v.author||"",logoPosition:v.logoPosition||"NONE",showTimestamp:!!v.showTimestamp,showFooterCount:v.showFooterCount!==false,channelId:v.channelId,minAccountDays:v.minAccountDays||0,minMemberDays:v.minMemberDays||0,status:v.status,insufficientPolicy:v.insufficientPolicy||"UNIQUE",minimumParticipants:v.minimumParticipants||1,extensionsUsed:v.extensionsUsed||0,maxExtensions:v.maxExtensions||1,extensionMinutes:v.extensionMinutes||60,closureReason:v.closureReason||null,endsAt:v.endsAt,createdAt:v.createdAt,prizes:v.prizes.map((p:any)=>({label:p.label,mode:p.mode,quantity:p.quantity,winner:p.winner||null,delivery:p.delivery||null})),participants:(v.participants||[]).length,lastError:v.lastError||null};}
async function getGiveaways(_req:Request,{params}:{params:{id:string}}){
 const a=await access(params.id);if(!a)return NextResponse.json({error:"Acceso no autorizado"},{status:403});
 encryptionKeyReady();
 const [rows,sources]=await Promise.all([prisma.setting.findMany({where:{key:{startsWith:prefix(a.bot.id)}},orderBy:{updatedAt:"desc"},take:100}),a.sharedPlan==="BETA"?Promise.resolve([]):prisma.deliverySource.findMany({where:{botId:a.bot.id,enabled:true},select:{id:true,name:true,stockItems:{where:{status:"AVAILABLE"},select:{productKey:true}}}})]);
 const stock=sources.flatMap(s=>{const counts=new Map<string,number>();for(const i of s.stockItems)counts.set(i.productKey,(counts.get(i.productKey)||0)+1);return Array.from(counts,([productKey,available])=>({sourceId:s.id,sourceName:s.name,productKey,available}));});
 return NextResponse.json({giveaways:rows.flatMap(r=>{try{return [publicRecord(JSON.parse(r.value))];}catch{console.error("[Giveaways] Invalid stored giveaway record");return [];}}),stock},{headers:{"Cache-Control":"private, no-store, max-age=0","Pragma":"no-cache"}});
}
async function postGiveaway(req:Request,{params}:{params:{id:string}}){
 const a=await access(params.id);if(!a)return NextResponse.json({error:"Acceso no autorizado"},{status:403});
 const raw=await req.json().catch(()=>null);
 if(raw?.action==="cancel"||raw?.action==="retry"){
 const id=z.string().uuid().safeParse(raw.id);if(!id.success)return NextResponse.json({error:"ID inválido"},{status:400});
 try{await prisma.$transaction(async tx=>{
 const key=prefix(a.bot.id)+id.data;await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))::text AS locked`;
 const row=await tx.setting.findUnique({where:{key}});if(!row)throw Error("NOT_FOUND");const v=JSON.parse(row.value);
 if(raw.action==="cancel"){if(!["QUEUED","ACTIVE","PUBLISH_FAILED"].includes(v.status))throw Error("INVALID_STATE");v.status="CANCELLED";await tx.internalStockItem.updateMany({where:{reservationKey:{startsWith:"giveaway:"+v.id+":"},status:"RESERVED"},data:{status:"AVAILABLE",reservationKey:null}});}
 else{if(v.status==="PUBLISH_FAILED")v.status="QUEUED";else if(v.status==="ENDED"){for(const p of v.prizes)if(p.delivery==="FAILED")p.delivery="PENDING";}else throw Error("INVALID_STATE");}
 v.lastError=null;await tx.setting.update({where:{key},data:{value:JSON.stringify(v)}});
 });await signalBotChange(a.guildId,"giveaways");return NextResponse.json({success:true});}catch{return NextResponse.json({error:"No se pudo realizar esta acción en el estado actual."},{status:409});}
 }
 const parsed=schema.safeParse(raw);if(!parsed.success)return NextResponse.json({error:"Revisa los campos del sorteo y los premios."},{status:400});
 if(a.sharedPlan==="BETA"&&parsed.data.prizes.some(p=>p.mode!=="MANUAL"||p.deliveryTemplate))return NextResponse.json({error:"Beta admite premios de entrega manual. La entrega automática requiere Premium."},{status:403});
 const d=parsed.data,id=d.requestId||randomUUID(),key=prefix(a.bot.id)+id;
 if(d.prizes.some(p=>p.mode!=="MANUAL"||p.deliveryTemplate)&&!encryptionKeyReady())return NextResponse.json({error:"La entrega automática no está disponible temporalmente. El equipo técnico debe revisar la configuración."},{status:503});
 try{await prisma.$transaction(async tx=>{
 await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))::text AS locked`;
 const existing=await tx.setting.findUnique({where:{key},select:{key:true}});if(existing)return;
 const places:any[]=[];
 for(let i=0;i<d.prizes.length;i++){
 const p=d.prizes[i];
 const item:any={label:p.label,mode:p.mode,quantity:p.quantity,delivery:null,unitPrice:p.unitPrice??null,currency:p.currency};
 if(p.deliveryTemplate)item.deliveryTemplate=encryptSecret(p.deliveryTemplate);
 if(p.mode==="TEXT"){if(!p.text?.trim())throw Error("TEXT");const privateText=p.text.trim();const publicFields=[d.title,d.description,d.footer,d.author,d.buttonLabel,d.bannerUrl,d.thumbnailUrl,d.footerIconUrl,...d.prizes.map(x=>x.label)];if(publicFields.some(x=>x.includes(privateText)))throw Error("PUBLIC_SECRET");item.secret=encryptSecret(p.text);}
 if(p.mode==="STOCK"){
 if(!p.sourceId||!p.productKey)throw Error("STOCK");
 const source=await tx.deliverySource.findFirst({where:{id:p.sourceId,botId:a.bot.id,enabled:true},select:{id:true}});if(!source)throw Error("STOCK");
 const candidates=await tx.internalStockItem.findMany({where:{sourceId:source.id,productKey:p.productKey,status:"AVAILABLE"},orderBy:{createdAt:"asc"},take:p.quantity,select:{id:true}});
 if(candidates.length!==p.quantity)throw Error("STOCK");
 const reservationKey="giveaway:"+id+":"+i;
 const reserved=await tx.internalStockItem.updateMany({where:{id:{in:candidates.map(c=>c.id)},status:"AVAILABLE"},data:{status:"RESERVED",reservationKey}});
 if(reserved.count!==p.quantity)throw Error("STOCK");
 item.reservationKey=reservationKey;
 }
 places.push(item);
 }
 const v={id,botId:a.bot.id,guildId:a.guildId,createdAt:new Date().toISOString(),hostedBy:a.u.discordId||null,title:d.title,description:d.description,bannerUrl:d.bannerUrl,thumbnailUrl:d.thumbnailUrl,footerIconUrl:d.footerIconUrl,channelId:d.channelId,minAccountDays:d.minAccountDays,minMemberDays:d.minMemberDays,requiredRoleId:d.requiredRoleId||null,pingRoleId:d.pingRoleId||null,color:d.color,buttonLabel:d.buttonLabel,footer:d.footer,author:d.author,logoPosition:d.logoPosition,showTimestamp:d.showTimestamp,showFooterCount:d.showFooterCount,duration:d.duration,insufficientPolicy:d.insufficientPolicy,minimumParticipants:d.minimumParticipants,extensionMinutes:d.extensionMinutes,maxExtensions:d.maxExtensions,extensionsUsed:0,prizes:places,participants:[],status:"QUEUED",endsAt:null};
 await tx.setting.create({data:{key,value:JSON.stringify(v),category:"WEB_GIVEAWAY",isPublic:false}});
 },{timeout:15000});await signalBotChange(a.guildId,"giveaways");return NextResponse.json({success:true,id},{headers:{"Cache-Control":"private, no-store"}});}
 catch(e){return NextResponse.json({error:e instanceof Error&&e.message==="STOCK"?"Stock insuficiente o no pertenece a este bot.":e instanceof Error&&e.message==="TEXT"?"Introduce el contenido privado del premio.":e instanceof Error&&e.message==="PUBLIC_SECRET"?"El contenido privado del premio no puede aparecer en campos públicos.":"No se pudo guardar el sorteo."},{status:409});}
}

export async function GET(req:Request,ctx:{params:{id:string}}){try{return await getGiveaways(req,ctx);}catch{console.error("[Giveaways] GET failed");return NextResponse.json({error:"No se pudo consultar el historial. Inténtalo de nuevo."},{status:500,headers:{"Cache-Control":"private, no-store"}});}}
export async function POST(req:Request,ctx:{params:{id:string}}){try{return await postGiveaway(req,ctx);}catch{console.error("[Giveaways] POST failed");return NextResponse.json({error:"No se pudo confirmar la solicitud. Consulta el historial antes de repetirla."},{status:500,headers:{"Cache-Control":"private, no-store"}});}}
