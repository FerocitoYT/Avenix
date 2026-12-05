import {prisma} from "@/lib/prisma";
import {parseSharedGrant,grantActive,sharedGrantKey} from "@/lib/shared-plan";
export async function licensedBot(guildId:string,userId?:string){
 const row=await prisma.setting.findUnique({where:{key:sharedGrantKey(guildId)}});
 if(row){
  const grant=row.category==="BOT_SHARED_GRANT"&&!row.isPublic?parseSharedGrant(row.value):null;
  if(!grant||grant.guildId!==guildId||!grantActive(grant)||(userId&&userId!==grant.userId))return null;
  const bots=await prisma.botInstance.findMany({where:{OR:[{guildId},{allowedGuildIds:{has:guildId}}],service:{status:"ACTIVE",serviceType:"DISCORD_BOT"}},include:{configuration:true,service:true}});
  const eligible=bots.filter(b=>b.guildId===guildId||b.allowedGuildIds.slice(0,Math.max(0,b.additionalGuildSlots)).includes(guildId));
  const b=eligible.length===1?eligible[0]:null;
  if(!b||b.id!==grant.botId||b.guildId!==guildId||b.botClientId!==grant.applicationId||b.service.userId!==grant.userId||b.configuration?.tokenSecretRef)return null;
  if(!await prisma.user.findFirst({where:{id:grant.userId,isActive:true},select:{id:true}}))return null;
  if(grant.plan==="PREMIUM"&&!await prisma.subscription.findFirst({where:{userId:grant.userId,serviceId:b.serviceId,status:"ACTIVE",currentPeriodStart:{lte:new Date()},currentPeriodEnd:{gt:new Date()}},select:{id:true}}))return null;
  return b;
 }
 const now=new Date();
 const bots=await prisma.botInstance.findMany({where:{OR:[{guildId},{allowedGuildIds:{has:guildId}}],service:{status:"ACTIVE",serviceType:"DISCORD_BOT",subscriptions:{some:{status:{in:["ACTIVE","TRIALING"]},currentPeriodStart:{lte:now},currentPeriodEnd:{gt:now}}}}},include:{configuration:true,service:true}});
 const eligible=bots.filter(b=>b.guildId===guildId||b.allowedGuildIds.slice(0,Math.max(0,b.additionalGuildSlots)).includes(guildId));
 return eligible.length===1&&(!userId||eligible[0].service.userId===userId)?eligible[0]:null;
}
