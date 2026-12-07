import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {sharedGrantKey,parseSharedGrant} from "@/lib/shared-plan";
import {z} from "zod";
export const dynamic="force-dynamic";
const fail=(status:number,error:string)=>NextResponse.json({error},{status});
export async function POST(req:Request){
 if(!["https://www.axyon.es","https://axyon.es"].includes(req.headers.get("origin")||""))return fail(403,"ORIGIN");
 const u=await getCurrentUser();if(!u?.discordId)return fail(403,"LINK_DISCORD");
 const p=z.object({serviceId:z.string().min(1).max(100),guildId:z.string().regex(/^\d{17,22}$/)}).safeParse(await req.json().catch(()=>null));if(!p.success)return fail(400,"INVALID");
 const {serviceId,guildId}=p.data,applicationId="1574356743125729351",token=process.env.AXYON_OFFICIAL_BOT_TOKEN;
 if(!token)return fail(503,"UNAVAILABLE");
 try{
 const call=async(path:string)=>{const r=await fetch("https://discord.com/api/v10"+path,{headers:{Authorization:"Bot "+token},cache:"no-store",signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error("DISCORD");return r.json();};
 const [me,guild]=await Promise.all([call("/users/@me"),call("/guilds/"+guildId)]);
 if(me.id!==applicationId||me.bot!==true||guild.id!==guildId||guild.owner_id!==u.discordId)return fail(403,"OWNER_REQUIRED");
 const botId=await prisma.$transaction(async tx=>{
 await tx.$queryRaw`SELECT pg_advisory_xact_lock(8242093)::text AS locked`;
 await tx.$queryRaw`SELECT pg_advisory_xact_lock(8242092)::text AS locked`;
 const user=await tx.user.findFirst({where:{id:u.id,isActive:true,discordId:guild.owner_id}});if(!user)throw Error("OWNER_REQUIRED");
 const now=new Date();
 const sub=await tx.subscription.findFirst({where:{userId:u.id,serviceId,status:"ACTIVE",currentPeriodStart:{lte:now},currentPeriodEnd:{gt:now},service:{status:"ACTIVE",userId:u.id}},include:{service:{include:{botInstance:{include:{configuration:true}}}}}});
 if(!sub)throw Error("LICENSE");
 const seat=await tx.setting.findUnique({where:{key:"axyon:premium:seat:"+sub.id}});
 const v=seat&&!seat.isPublic&&seat.category==="BOT_PREMIUM_SEAT"?JSON.parse(seat.value):null;
 const bot=sub.service?.botInstance;
 if(!seat||!v||!bot||v.userId!==u.id||v.serviceId!==serviceId||v.subscriptionId!==sub.id||v.botId!==bot.id||v.guildId||bot.guildId||bot.botClientId!==applicationId||bot.configuration?.tokenSecretRef)throw Error("LICENSE");
 const grantRow=await tx.setting.findUnique({where:{key:sharedGrantKey(guildId)}});
 const occupants=await tx.botInstance.findMany({where:{OR:[{guildId},{allowedGuildIds:{has:guildId}}]},include:{service:true,configuration:true}});
 if(grantRow){
 const grant=grantRow.category==="BOT_SHARED_GRANT"&&!grantRow.isPublic?parseSharedGrant(grantRow.value):null;
 if(!grant||grant.plan!=="BETA"||grant.userId!==u.id||grant.guildId!==guildId||grant.applicationId!==applicationId||grant.status!=="ACTIVE"||!grant.test)throw Error("GUILD_OCCUPIED");
 const beta=occupants.length===1?occupants[0]:null;
 const betaSeat=await tx.setting.findUnique({where:{key:"axyon:beta:test:"+u.id}});
 const b=betaSeat&&betaSeat.category==="BOT_BETA_TEST"&&!betaSeat.isPublic?JSON.parse(betaSeat.value):null;
 if(!beta||beta.id!==grant.botId||beta.guildId!==guildId||beta.botClientId!==applicationId||beta.service.userId!==u.id||beta.service.status!=="ACTIVE"||beta.configuration?.tokenSecretRef||beta.allowedGuildIds.length||!b||b.userId!==u.id||b.guildId!==guildId||b.botId!==beta.id||b.plan!=="BETA"||b.test!==true||b.lifetime!==true)throw Error("GUILD_OCCUPIED");
 const existing=await tx.guild.findUnique({where:{id:guildId}});
 if(!existing||existing.ownerId!==guild.owner_id)throw Error("GUILD_OCCUPIED");
 // Keep the paid instance and billing association; retain all guild-scoped data.
 await tx.botInstance.update({where:{id:beta.id},data:{guildId:null,status:"STOPPED"}});
 await tx.botInstance.update({where:{id:bot.id},data:{guildId,status:"STOPPED"}});
 await tx.setting.update({where:{key:grantRow.key},data:{value:JSON.stringify({botId:bot.id,userId:u.id,guildId,applicationId,plan:"PREMIUM",status:"ACTIVE",expiresAt:sub.currentPeriodEnd.getTime(),test:false})}});
 await tx.setting.update({where:{key:seat.key},data:{value:JSON.stringify({...v,guildId,previousBetaBotId:beta.id})}});
 await tx.setting.update({where:{key:betaSeat!.key},data:{value:JSON.stringify({...b,status:"UPGRADED",premiumBotId:bot.id})}});
 await tx.auditLog.create({data:{userId:u.id,action:"BETA_UPGRADED_TO_PREMIUM",entityType:"BOT",entityId:bot.id,detailsJson:{guildId,previousBotId:beta.id,subscriptionId:sub.id}}});
 return bot.id;
 }
 if(occupants.length)throw Error("GUILD_OCCUPIED");
 const existing=await tx.guild.findUnique({where:{id:guildId}});
 if(existing){
 if(existing.ownerId!==guild.owner_id)throw Error("GUILD_OCCUPIED");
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
 }else await tx.guild.create({data:{id:guildId,name:guild.name,ownerId:guild.owner_id,icon:guild.icon||null}});
 await tx.botInstance.update({where:{id:bot.id},data:{guildId,status:"STOPPED"}});
 await tx.setting.create({data:{key:sharedGrantKey(guildId),category:"BOT_SHARED_GRANT",isPublic:false,value:JSON.stringify({botId:bot.id,userId:u.id,guildId,applicationId,plan:"PREMIUM",status:"ACTIVE",expiresAt:sub.currentPeriodEnd.getTime(),test:false})}});
 await tx.setting.update({where:{key:seat.key},data:{value:JSON.stringify({...v,guildId})}});
 return bot.id;
 },{isolationLevel:"Serializable"});
 return NextResponse.json({ok:true,botId});
 }catch(e){const code=e instanceof Error?e.message:"";return fail(409,["GUILD_OCCUPIED","LICENSE","OWNER_REQUIRED","DISCORD"].includes(code)?code:"ACTIVATION_FAILED");}
}
