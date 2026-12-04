import {prisma} from "@/lib/prisma";
import {licensedBot} from "@/lib/licensed-bot";
export type Migration={id:string;botId:string;applicationId:string;ownerId:string;sourceId:string;sourceName:string;targetId:string;targetName:string;createdAt:number;expiresAt:number};
export const migrationKey=(id:string)=>"backup:member-migration:"+id;
export async function activeMemberMigration(id:string){
 if(!/^[a-f0-9-]{36}$/i.test(id))return null;
 const row=await prisma.setting.findUnique({where:{key:migrationKey(id)}});
 if(!row||row.category!=="BOT_MEMBER_MIGRATION"||row.isPublic)return null;
 const data=JSON.parse(row.value) as Migration;
 if(data.id!==id||data.expiresAt<=Date.now())return null;
 const instance=await licensedBot(data.targetId,data.ownerId);
 if(!instance||instance.id!==data.botId||instance.guildId!==data.targetId||instance.botClientId!==data.applicationId||!instance.configuration?.tokenSecretRef||!instance.configuration.oauthClientSecretRef)return null;
 return {data,instance};
}
