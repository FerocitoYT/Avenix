import {prisma} from "@/lib/prisma";
export async function licensedBot(guildId:string,userId?:string){
 const now=new Date();
 const bots=await prisma.botInstance.findMany({where:{OR:[{guildId},{allowedGuildIds:{has:guildId}}],service:{...(userId?{userId}:{}),status:"ACTIVE",serviceType:"DISCORD_BOT",subscriptions:{some:{...(userId?{userId}:{}),status:{in:["ACTIVE","TRIALING"]},currentPeriodStart:{lte:now},currentPeriodEnd:{gt:now}}}}},include:{configuration:true}});
 const eligible=bots.filter(b=>b.guildId===guildId||b.allowedGuildIds.slice(0,Math.max(0,b.additionalGuildSlots)).includes(guildId));
 return eligible.length===1?eligible[0]:null;
}
