import {prisma} from "@/lib/prisma";
import {decryptSecret} from "@/lib/crypto";
import {z} from "zod";
import {clockValues,validZone} from "@/lib/voice-clock";
export const counterSchema=z.object({channelId:z.string().regex(/^\d{17,22}$/),template:z.string().trim().min(1).max(100),custom:z.string().max(40),enabled:z.boolean(),timezone:z.string().max(100).refine(validZone,"Zona horaria inválida").default("UTC"),hour12:z.boolean().default(false),roleId:z.string().regex(/^\d{17,22}$/).optional().or(z.literal(""))});
export const countersSchema=z.array(counterSchema).max(10).refine(a=>new Set(a.map(x=>x.channelId)).size===a.length,"Canales duplicados");
export type Counter=z.infer<typeof counterSchema>;
export const counterKey=(id:string)=>"voice:counters:"+id;
export async function syncCounters(id:string,counters:Counter[]){
 const now=new Date();
 const bot=await prisma.botInstance.findFirst({where:{guildId:id,service:{status:"ACTIVE",serviceType:"DISCORD_BOT",subscriptions:{some:{status:{in:["ACTIVE","TRIALING"]},currentPeriodStart:{lte:now},currentPeriodEnd:{gt:now}}}}},include:{configuration:true}});
 if(!bot?.configuration?.tokenSecretRef)throw Error("Bot activo o credenciales no disponibles");
 const token=decryptSecret(bot.configuration.tokenSecretRef);
 async function call(path:string,body?:object){const r=await fetch("https://discord.com/api/v10"+path,{method:body?"PATCH":"GET",headers:{Authorization:"Bot "+token,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined,cache:"no-store",signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error("Discord: "+r.status);return r.json();}
 const [guild,channels]=await Promise.all([call("/guilds/"+id+"?with_counts=true"),call("/guilds/"+id+"/channels")]);
 const values:Record<string,string|number>={members:guild.approximate_member_count??"N/D",online:guild.approximate_presence_count??"N/D",boosts:guild.premium_subscription_count??"N/D",roles:Array.isArray(guild.roles)?guild.roles.length-1:"N/D",channels:channels.length,voice:channels.filter((c:{type:number})=>c.type===2).length,text:channels.filter((c:{type:number})=>c.type===0).length,server:guild.name};
 const results=[];
 for(const c of counters.filter(x=>x.enabled)){
 const channel=channels.find((x:{id:string;type:number})=>x.id===c.channelId&&x.type===2);
 if(!channel){results.push({channelId:c.channelId,status:"Canal de voz no encontrado"});continue;}
 const clock=clockValues(c.timezone,c.hour12); const dynamic:Record<string,string|number>={...values,...clock,invoice:"N/D",rolemembers:"N/D",bots:"N/D"};
 const name=c.template.replace(/\{([a-z]+)\}/g,(match,key)=>key==="custom"?c.custom:String(dynamic[key]??match)).trim();
 if(!name||name.length>100){results.push({channelId:c.channelId,status:"Nombre inválido (1–100 caracteres)"});continue;}
 if(name===channel.name){results.push({channelId:c.channelId,status:"Sin cambios"});continue;}
 try{await call("/channels/"+c.channelId,{name});results.push({channelId:c.channelId,status:"Actualizado"});}catch(e){results.push({channelId:c.channelId,status:e instanceof Error?e.message:"Error"});}
 }
 return results;
}
