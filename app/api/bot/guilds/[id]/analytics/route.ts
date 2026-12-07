import {authorizeGuild} from "@/lib/bot-access";
import {prisma} from "@/lib/prisma";
import {NextResponse} from "next/server";
import {z} from "zod";
export const dynamic="force-dynamic";
type C={params:{id:string}};
export async function GET(req:Request,{params}:C){
 const a=await authorizeGuild(params.id,"analytics");if(!a.ok)return NextResponse.json({error:a.error},{status:a.status});
 const days=Number(new URL(req.url).searchParams.get("days")||30);
 if(![7,30,90].includes(days))return NextResponse.json({error:"Periodo inválido"},{status:400});
 const since=new Date();since.setUTCHours(0,0,0,0);since.setUTCDate(since.getUTCDate()-days+1);
 const [daily,setting]=await Promise.all([prisma.serverAnalyticsDaily.findMany({where:{guildId:params.id,date:{gte:since}},orderBy:{date:"asc"}}),prisma.setting.findUnique({where:{key:"analytics:config:"+params.id}})]);
 const previousSince=new Date(since.getTime()-days*86400000);
 const previous=await prisma.serverAnalyticsDaily.findMany({where:{guildId:params.id,date:{gte:previousSince,lt:since}},orderBy:{date:"asc"}});
 const counts=(v:unknown)=>Object.fromEntries(Object.entries(v&&typeof v==="object"?v:{}).filter(([id,n])=>/^\d{17,22}$/.test(id)&&typeof n==="number"&&Number.isFinite(n)&&n>=0));
 const prefix="analytics:activity:"+params.id+":";
 const keys=Array.from({length:days},(_,i)=>prefix+new Date(since.getTime()+i*86400000).toISOString().slice(0,10));
 const rows=await prisma.setting.findMany({where:{key:{in:keys},category:"ANALYTICS_ACTIVITY",isPublic:false},select:{key:true,value:true}});
 const activity=rows.flatMap(r=>{try{const v=JSON.parse(r.value);if(!Array.isArray(v.hours)||v.hours.length!==24||!v.hours.every((n:unknown)=>typeof n==="number"&&Number.isFinite(n)&&n>=0))return [];return [{date:r.key.slice(prefix.length),joins:Number(v.joins)||0,leaves:Number(v.leaves)||0,hours:v.hours as number[],peakActiveMinute:Number(v.peakActiveMinute)||0,channels:counts(v.channels),voice:counts(v.voice),voiceSamples:Number(v.voiceSamples)||0}]}catch{return []}});
 return NextResponse.json({daily,previous,activity,enabled:setting?JSON.parse(setting.value).enabled!==false:true},{headers:{"Cache-Control":"private, no-store"}});
}
export async function PUT(req:Request,{params}:C){
 const a=await authorizeGuild(params.id,"analytics");if(!a.ok)return NextResponse.json({error:a.error},{status:a.status});
 const parsed=z.object({enabled:z.boolean()}).safeParse(await req.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Configuración inválida"},{status:400});
 const key="analytics:config:"+params.id,value=JSON.stringify(parsed.data);
 await prisma.setting.upsert({where:{key},create:{key,value,category:"ANALYTICS",isPublic:false},update:{value}});
 return NextResponse.json({success:true});
}
