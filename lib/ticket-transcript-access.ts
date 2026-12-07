import {licensedBot} from "@/lib/licensed-bot";
import {sharedGrantKey} from "@/lib/shared-plan";
import {prisma} from "@/lib/prisma";
import {decryptSecret} from "@/lib/crypto";
export const roleKey=(guildId:string)=>"tickets:transcript-roles:"+guildId;
export async function ticketRoles(guildId:string):Promise<string[]>{
 const row=await prisma.setting.findUnique({where:{key:roleKey(guildId)}});
 if(!row)return [];
 const roles:unknown=JSON.parse(row.value);
 return Array.isArray(roles)?roles.filter((r):r is string=>typeof r==="string"&&/^\d{17,22}$/.test(r)&&r!==guildId):[];
}
export async function guildBotToken(guildId:string){
 const shared=await prisma.setting.findUnique({where:{key:sharedGrantKey(guildId)},select:{key:true}});
 if(shared){const bot=await licensedBot(guildId);return bot?.botClientId==="1574356743125729351"&&!bot.configuration?.tokenSecretRef?process.env.AXYON_OFFICIAL_BOT_TOKEN||"":"";}
 const instance=await prisma.botInstance.findFirst({where:{guildId,configuration:{is:{tokenSecretRef:{not:null}}}},select:{configuration:{select:{tokenSecretRef:true}}}});
 if(instance?.configuration?.tokenSecretRef)return decryptSecret(instance.configuration.tokenSecretRef);
 const custom=await prisma.customBotInstance.findUnique({where:{guildId},select:{encryptedBotToken:true}});
 if(custom)return decryptSecret(custom.encryptedBotToken);
 return guildId==="1574110968584077454"?(process.env.TICKET_ROLE_CHECK_BOT_TOKEN||process.env.DISCORD_BOT_TOKEN||""):"";
}
export async function discordGuildRoles(guildId:string):Promise<{id:string;name:string}[]>{
 // Prefer an authoritative REST response. A fresh catalogue is only a UI/role
 // selection fallback; it must never authorize a user's transcript access.
 let failure="Bot no configurado";
 try{
  const token=await guildBotToken(guildId);
  if(token){
   const r=await fetch("https://discord.com/api/v10/guilds/"+guildId+"/roles",{headers:{Authorization:"Bot "+token},cache:"no-store",signal:AbortSignal.timeout(6000)});
   if(r.ok){const roles=await r.json() as {id:string;name:string;position:number}[];return roles.filter(r=>r.id!==guildId).sort((a,b)=>b.position-a.position).map(({id,name})=>({id,name}));}
   failure="Discord HTTP "+r.status;
  }
 }catch{failure="No se pudo conectar con Discord";}
 const bot=await licensedBot(guildId);
 if(bot){
  const key="discord:roles:"+guildId+":"+bot.id;
  const row=await prisma.setting.findUnique({where:{key}});
  if(row?.category==="DISCORD_ROLE_CATALOGUE"&&!row.isPublic){
   try{
    const v=JSON.parse(row.value);
    const age=Date.now()-Number(v.at);
    if(v.guildId===guildId&&v.instanceId===bot.id&&v.applicationId===bot.botClientId&&Number.isFinite(age)&&age>=-5000&&age<=180000&&Array.isArray(v.roles)&&v.roles.length<=250){
     return v.roles.filter((r:unknown):r is {id:string;name:string}=>!!r&&typeof r==="object"&&"id" in r&&"name" in r&&typeof r.id==="string"&&/^\d{17,22}$/.test(r.id)&&r.id!==guildId&&typeof r.name==="string"&&r.name.length<=100).map((r:{id:string;name:string})=>({id:r.id,name:r.name}));
    }
   }catch{}
  }
 }
 throw Error(failure+"; catálogo de roles no disponible o caducado");
}
