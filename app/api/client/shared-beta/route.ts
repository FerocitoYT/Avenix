import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {sharedGrantKey,parseSharedGrant,grantActive,BETA_MODULES} from "@/lib/shared-plan";
import {z} from "zod";
export const dynamic="force-dynamic";
export const maxDuration=30;
const fail=(status:number,error:string)=>NextResponse.json({error},{status});
const key=(id:string)=>"axyon:beta:test:"+id;
async function context(){const session=await getCurrentUser();if(!session)return null;const user=await prisma.user.findFirst({where:{id:session.id,isActive:true},select:{id:true,discordId:true,role:true}});if(!user)return null;const row=await prisma.setting.findUnique({where:{key:key(user.id)}});if(!row||row.category!=="BOT_BETA_TEST"||row.isPublic)return null;try{const v=JSON.parse(row.value);return v.userId===user.id&&v.test===true&&v.plan==="BETA"&&v.lifetime===true?{user,row,v}:null;}catch{return null;}}
export async function GET(){const a=await context();if(!a)return fail(403,"No tienes una plaza de pruebas asignada");const guildId=typeof a.v.guildId==="string"?a.v.guildId:null;const row=guildId?await prisma.setting.findUnique({where:{key:sharedGrantKey(guildId)}}):null;const g=row?parseSharedGrant(row.value):null;return NextResponse.json({test:true,priceCents:0,lifetime:true,modules:BETA_MODULES,guildId,active:!!g&&g.userId===a.user.id&&g.plan==='BETA'&&grantActive(g),upgraded:!!g&&g.userId===a.user.id&&g.plan==='PREMIUM',botId:g?.userId===a.user.id?g.botId:null,ready:process.env.AXYON_SHARED_TEST_ACTIVATION==="true"&&!!process.env.AXYON_OFFICIAL_BOT_TOKEN,applicationId:"1574356743125729351"},{headers:{"Cache-Control":"no-store"}});}
export async function POST(req:Request){
 const origin=req.headers.get("origin");if(!origin||![new URL(req.url).origin,"https://www.axyon.es","https://axyon.es"].includes(origin))return fail(403,"Origen no permitido");
 if(process.env.AXYON_SHARED_TEST_ACTIVATION!=="true")return fail(503,"Activación de pruebas todavía deshabilitada");
 const a=await context();if(!a)return fail(403,"No tienes una plaza de pruebas asignada");
 if(!a.user.discordId)return fail(409,"Vincula tu cuenta de Discord antes de activar la Beta");
 const p=z.object({guildId:z.string().regex(/^\d{17,22}$/)}).safeParse(await req.json().catch(()=>null));if(!p.success)return fail(400,"ID de servidor inválido");
 const guildId=p.data.guildId,applicationId="1574356743125729351",token=process.env.AXYON_OFFICIAL_BOT_TOKEN;if(!token)return fail(503,"Credenciales oficiales no configuradas");
 try{
 const call=async(path:string)=>{const r=await fetch("https://discord.com/api/v10"+path,{headers:{Authorization:"Bot "+token},cache:"no-store",signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error("Discord no permite acceder al servidor. Invita primero al bot oficial.");return r.json();};
 const [me,guild]=await Promise.all([call("/users/@me"),call("/guilds/"+guildId)]);
 if(me.id!==applicationId||me.bot!==true)return fail(503,"La aplicación oficial no coincide");
 if(guild.owner_id!==a.user.discordId)return fail(403,"Debes ser propietario del servidor de destino");
 const result=await prisma.$transaction(async tx=>{
 await tx.$queryRaw`SELECT pg_advisory_xact_lock(8242092)::text AS locked`;
 const current=await tx.setting.findUnique({where:{key:a.row.key}});if(!current||current.value!==a.row.value||current.isPublic||current.category!=="BOT_BETA_TEST")throw Error("La licencia cambió. Recarga el panel.");
 if(a.v.guildId)throw Error("Tu plaza ya está vinculada a un servidor.");
 if(await tx.setting.findUnique({where:{key:sharedGrantKey(guildId)}})||await tx.botInstance.findFirst({where:{OR:[{guildId},{allowedGuildIds:{has:guildId}}]}}))throw Error("Este servidor ya tiene una instancia vinculada. Usa un servidor de pruebas distinto.");
 // A previously discovered guild may be claimed only by its verified owner
 // when it has no existing service or guild-scoped records. Never erase old data.
 const existing=await tx.guild.findUnique({where:{id:guildId}});
 if(existing){
 if(existing.ownerId!==guild.owner_id)throw Error("El servidor ya está registrado con otro propietario. Contacta con soporte.");
 const records=await tx.$queryRaw<{occupied:boolean}[]>`SELECT (EXISTS (SELECT 1 FROM "AutoRole" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "AutomationFlow" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "CustomBotInstance" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "DiscordLogEvent" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "EconomyItem" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "EconomyTransaction" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "EconomyUser" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "Giveaway" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "GuildBackup" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "GuildLogConfig" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "GuildMember" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "GuildSubscription" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "LevelConfig" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "LevelUser" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "ModCase" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "PublishedMessage" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "RoleMenu" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "SecurityConfig" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "SecurityRule" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "ServerAnalyticsDaily" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "StudioEmbed" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "TemporaryRole" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "Ticket" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "TicketCategory" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "TicketPanel" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "VerificationCaptchaSession" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "VerificationConfig" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "VerificationRecord" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "WelcomeConfig" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "AuditLog" WHERE "guildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "Setting" WHERE key LIKE '%' || ${guildId} || '%')
 OR EXISTS (SELECT 1 FROM "MemberRestoreJob" WHERE "sourceGuildId" = ${guildId} OR "targetGuildId" = ${guildId})
 OR EXISTS (SELECT 1 FROM "VerificationConfig" WHERE "targetGuildId" = ${guildId})) AS occupied`;
 if(records.length!==1||records[0].occupied)throw Error("El servidor ya está registrado con datos previos. Contacta con soporte para revisarlos.");
 await tx.guild.update({where:{id:guildId},data:{name:guild.name,ownerId:guild.owner_id,icon:guild.icon||null,isActive:true}});
 }else{
 await tx.guild.create({data:{id:guildId,name:guild.name,ownerId:guild.owner_id,icon:guild.icon||null}});
 }
 const service=await tx.service.create({data:{userId:a.user.id,name:"Axyon Beta (pruebas)",serviceType:"DISCORD_BOT",planName:"Beta vitalicia",status:"ACTIVE",monthlyCostCents:0}});
 const bot=await tx.botInstance.create({data:{serviceId:service.id,name:"Axyon Beta",botClientId:applicationId,guildId,status:"STOPPED"}});
 await tx.botConfiguration.create({data:{botInstanceId:bot.id,modulesEnabled:[...BETA_MODULES]}});
 await tx.setting.create({data:{key:sharedGrantKey(guildId),category:"BOT_SHARED_GRANT",isPublic:false,value:JSON.stringify({botId:bot.id,userId:a.user.id,guildId,applicationId,plan:"BETA",status:"ACTIVE",expiresAt:null,test:true})}});
 await tx.setting.update({where:{key:a.row.key},data:{value:JSON.stringify({...a.v,guildId,botId:bot.id,status:"ACTIVE"})}});
 await tx.auditLog.create({data:{userId:a.user.id,action:"BETA_TEST_ACTIVATED",entityType:"BOT",entityId:bot.id,detailsJson:{guildId,test:true}}});return bot.id;
 },{isolationLevel:"Serializable"});
 return NextResponse.json({ok:true,botId:result});
 }catch(e){return fail(409,e instanceof Error&&/^(Discord no permite|La licencia cambió|Tu plaza|Este servidor|El servidor)/.test(e.message)?e.message:"No se pudo activar la licencia de pruebas.");}
}
