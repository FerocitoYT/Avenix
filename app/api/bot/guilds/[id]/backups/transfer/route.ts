import {NextResponse} from "next/server";
import {migrationKey} from "@/lib/member-migration";
import {authorizeGuild} from "@/lib/bot-access";
import {licensedBot} from "@/lib/licensed-bot";
import {decryptSecret} from "@/lib/crypto";
import {prisma} from "@/lib/prisma";
import {randomUUID} from "node:crypto";
import {z} from "zod";
export const dynamic="force-dynamic";
export const maxDuration=60;
const fail=(status:number,error:string)=>NextResponse.json({error},{status});
const counter=(id:string)=>"backup:transfer-count:"+id;
const schema=z.object({action:z.enum(["PREVIEW","TRANSFER"]),botId:z.string().min(1),targetId:z.string().regex(/^\d{17,22}$/),backupKey:z.string().min(1).max(200),confirm:z.literal(true).optional(),includeMembers:z.boolean().default(false)});
type C={params:{id:string}};
type Role={id:string;name:string;permissions:string;position:number;managed:boolean;color:number;hoist:boolean;mentionable:boolean};
type Channel={id:string;name:string;type:number;position:number;parent_id?:string|null;topic?:string|null;nsfw?:boolean;rate_limit_per_user?:number};
type Snapshot={instanceId:string;roles:Role[];channels:Channel[]};
function used(value:string|undefined){if(value===undefined)return 0;const n=Number(value);if(!Number.isInteger(n)||n<0||n>3)throw Error("Contador no válido. Contacta con soporte.");return n;}
async function access(id:string,botId:string){const a=await authorizeGuild(id);if(!a.ok)return null;const user=await prisma.user.findFirst({where:{id:a.user.id,isActive:true},select:{id:true,discordId:true}});if(!user)return null;const bot=await licensedBot(id,user.id);if(!bot||bot.id!==botId||bot.guildId!==id)return null;return {user,bot};}
export async function GET(req:Request,{params}:C){try{const a=await access(params.id,new URL(req.url).searchParams.get("botId")||"");if(!a)return fail(403,"Solo el titular de la instancia principal puede transferirla.");const r=await prisma.setting.findUnique({where:{key:counter(a.bot.id)}});const migrations=await prisma.setting.findMany({where:{category:"BOT_MEMBER_MIGRATION",isPublic:false,key:{startsWith:"backup:member-migration:"}}});const current=migrations.map(x=>JSON.parse(x.value)).filter(x=>x.botId===a.bot.id&&x.ownerId===a.user.id&&x.targetId===params.id&&x.expiresAt>Date.now()).sort((x,y)=>y.createdAt-x.createdAt)[0];const memberMigration=current?{id:current.id,sourceName:current.sourceName,targetName:current.targetName,expiresAt:current.expiresAt,joined:await prisma.setting.count({where:{category:"BOT_MEMBER_MIGRATION_RECEIPT",isPublic:false,key:{startsWith:"backup:member-joined:"+current.id+":"}}})}:null;return NextResponse.json({used:used(r?.value),limit:3,remaining:3-used(r?.value),memberMigration},{headers:{"Cache-Control":"private, no-store"}});}catch{return fail(503,"No se pudo consultar el límite de transferencias");}}
export async function POST(req:Request,{params}:C){
 const origin=req.headers.get("origin");if(!origin||![new URL(req.url).origin,"https://axyon.es","https://www.axyon.es"].includes(origin))return fail(403,"Origen no permitido");
 const p=schema.safeParse(await req.json().catch(()=>null));if(!p.success)return fail(400,"Selecciona un backup y un servidor de destino válido");
 const b=p.data,source=params.id; if(source===b.targetId)return fail(400,"El servidor de destino debe ser diferente");
 try{
 const a=await access(source,b.botId);if(!a)return fail(403,"Solo el titular de una instancia principal activa puede transferirla.");
 if(!a.user.discordId)return fail(409,"Vincula tu cuenta de Discord a Axyon antes de transferir.");
 if(!a.bot.configuration?.tokenSecretRef||!a.bot.botClientId)return fail(409,"Configura primero las credenciales del bot.");
 if(a.bot.allowedGuildIds.includes(b.targetId))return fail(409,"El destino ya está vinculado como servidor adicional.");
 const existing=await prisma.botInstance.findFirst({where:{OR:[{guildId:b.targetId},{allowedGuildIds:{has:b.targetId}}]}});if(existing)return fail(409,"El servidor de destino ya está vinculado a una instancia.");
 // Guild-only legacy module settings may belong to another account. Do not reuse a previously registered destination.
 const prior=await prisma.guild.findUnique({where:{id:b.targetId},select:{id:true}});
 if(prior)return fail(409,"El destino ya está registrado en Axyon. Contacta con soporte para revisar su titularidad y configuraciones anteriores.");
 const row=await prisma.setting.findFirst({where:{key:b.backupKey,category:"BOT_BACKUP",isPublic:false}});
 if(!row||!row.key.startsWith("bot-backup:"+source+":"))return fail(404,"Copia no encontrada");
 const snap=JSON.parse(row.value) as Snapshot;if(snap.instanceId!==a.bot.id||!Array.isArray(snap.roles)||!Array.isArray(snap.channels)||snap.roles.length>250||snap.channels.length>500)return fail(403,"Copia no disponible para esta instancia.");
 const count=used((await prisma.setting.findUnique({where:{key:counter(a.bot.id)}}))?.value);if(count>=3)return fail(409,"Has agotado las tres transferencias gratuitas. Contacta con soporte.");
 const token=decryptSecret(a.bot.configuration.tokenSecretRef);
 const call=async(path:string)=>{const r=await fetch("https://discord.com/api/v10"+path,{headers:{Authorization:"Bot "+token},cache:"no-store",signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error("Discord no permite acceder al servidor o al bot ("+r.status+").");return r.json();};
 const [identity,from,to,roles,channels]=await Promise.all([call("/users/@me"),call("/guilds/"+source),call("/guilds/"+b.targetId),call("/guilds/"+b.targetId+"/roles"),call("/guilds/"+b.targetId+"/channels")]);
 if(identity.id!==a.bot.botClientId||from.owner_id!==a.user.discordId||to.owner_id!==a.user.discordId)return fail(403,"La cuenta de Discord vinculada debe ser propietaria de ambos servidores.");
 const me=await call("/guilds/"+b.targetId+"/members/"+identity.id);
 const perms=(roles as Role[]).filter(r=>r.id===b.targetId||me.roles.includes(r.id)).reduce((n,r)=>n|BigInt(r.permissions),BigInt(0));
 if(!(perms&BigInt(8))&&(!(perms&(BigInt(1)<<BigInt(4)))||!(perms&(BigInt(1)<<BigInt(28)))))return fail(403,"El bot necesita Gestionar canales y Gestionar roles en el destino.");
 const transferable={instanceId:a.bot.id,roles:snap.roles.filter(r=>!r.managed&&r.id!==source).map(r=>({...r,mentionable:false})),channels:snap.channels.filter(c=>[0,2,4,5].includes(c.type)).map(c=>({...c,permission_overwrites:[{id:b.targetId,type:0,allow:"0",deny:"1024"}]})),eligibleMembers:0,memberCapture:"Migración de estructura; no incluye datos de miembros",sourceGuildId:source};
 if(b.includeMembers&&!a.bot.configuration.oauthClientSecretRef)return fail(409,"Configura el Client Secret OAuth2 antes de activar la migración de miembros.");
 const eligibleMembers=b.includeMembers?await prisma.verificationRecord.count({where:{guildId:source,method:"OAUTH",revokedAt:null,scopes:{has:"guilds.join"},refreshTokenEncrypted:{not:null}}}):0;
 const migrationId=b.includeMembers?randomUUID():null;
 const preview={eligibleMembers,includeMembers:b.includeMembers,source:{id:source,name:from.name},target:{id:b.targetId,name:to.name},roles:transferable.roles.length,channels:transferable.channels.length,remaining:3-count};
 if(b.action==="PREVIEW")return NextResponse.json(preview);
 if(b.confirm!==true)return fail(400,"Confirma la transferencia de licencia");
 const backupKey="bot-backup:"+b.targetId+":"+randomUUID(),preventiveKey="bot-backup:"+b.targetId+":"+randomUUID();
 await prisma.$transaction(async tx=>{
 const current=await tx.botInstance.findFirst({where:{id:a.bot.id,guildId:source,botClientId:a.bot.botClientId,service:{userId:a.user.id,status:"ACTIVE",serviceType:"DISCORD_BOT",subscriptions:{some:{userId:a.user.id,status:{in:["ACTIVE","TRIALING"]},currentPeriodStart:{lte:new Date()},currentPeriodEnd:{gt:new Date()}}}}}});
 if(!current)throw Error("La instancia cambió. Vuelve a cargar el panel.");
 if(await tx.botInstance.findFirst({where:{OR:[{guildId:b.targetId},{allowedGuildIds:{has:b.targetId}}]}})||await tx.guild.findUnique({where:{id:b.targetId}}))throw Error("El destino ya está registrado o vinculado.");
 const fresh=await tx.setting.findUnique({where:{key:row.key}});if(!fresh||fresh.value!==row.value||fresh.isPublic||fresh.category!=="BOT_BACKUP")throw Error("La copia cambió. Vuelve a previsualizar.");
 const limit=await tx.setting.findUnique({where:{key:counter(current.id)}}),n=used(limit?.value);if(n>=3)throw Error("Límite de transferencias alcanzado.");
 await tx.setting.upsert({where:{key:counter(current.id)},create:{key:counter(current.id),value:String(n+1),category:"BOT_BACKUP_TRANSFER",isPublic:false},update:{value:String(n+1),isPublic:false}});
 await tx.guild.create({data:{id:b.targetId,name:to.name,ownerId:to.owner_id,icon:to.icon||null}});
 await tx.setting.create({data:{key:backupKey,value:JSON.stringify(transferable),category:"BOT_BACKUP",isPublic:false}});
 await tx.setting.create({data:{key:preventiveKey,value:JSON.stringify({instanceId:current.id,roles,channels,eligibleMembers:0,memberCapture:"Copia preventiva antes de transferencia"}),category:"BOT_BACKUP",isPublic:false}});
 if(migrationId)await tx.setting.create({data:{key:migrationKey(migrationId),category:"BOT_MEMBER_MIGRATION",isPublic:false,value:JSON.stringify({id:migrationId,botId:current.id,applicationId:current.botClientId,ownerId:a.user.id,sourceId:source,sourceName:from.name,targetId:b.targetId,targetName:to.name,createdAt:Date.now(),expiresAt:Date.now()+30*86400000})}});
 await tx.botInstance.update({where:{id:current.id},data:{guildId:b.targetId,allowedGuildIds:current.allowedGuildIds.filter(id=>id!==source&&id!==b.targetId),status:"RESTARTING",lastPingAt:null}});
 await tx.auditLog.create({data:{userId:a.user.id,action:"BOT_SERVER_TRANSFER",entityType:"BOT",entityId:current.id,detailsJson:{source,target:b.targetId,backupKey,preventiveKey,used:n+1}}});
 },{isolationLevel:"Serializable"});
 return NextResponse.json({ok:true,backupKey,remaining:2-count,targetId:b.targetId,migrationId});
 }catch(e){const message=e instanceof Error?e.message:"";return fail(409,/^(Discord no permite|La instancia cambió|El destino ya|La copia cambió|Límite de transferencias|Contador no válido)/.test(message)?message:"No se pudo completar la transferencia. No se ha confirmado ningún cambio; recarga el panel y revisa los permisos.");}
}
