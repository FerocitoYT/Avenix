import {prisma} from "@/lib/prisma";
import {getCurrentUser} from "@/lib/auth";
import {licensedBot} from "@/lib/licensed-bot";
export async function accountLinkContext(botId?:string){
 const session=await getCurrentUser();if(!session)return null;
 const user=await prisma.user.findFirst({where:{id:session.id,isActive:true},select:{id:true,discordId:true}});if(!user)return null;
 const bots=await prisma.botInstance.findMany({where:{...(botId?{id:botId}:{}),service:{userId:user.id,status:"ACTIVE",serviceType:"DISCORD_BOT"}},include:{configuration:true}});
 for(const b of bots){if(!b.guildId||!b.botClientId||!b.configuration?.oauthClientSecretRef)continue;const licensed=await licensedBot(b.guildId,user.id);if(licensed?.id===b.id)return {user,bot:b};}
 return null;
}
