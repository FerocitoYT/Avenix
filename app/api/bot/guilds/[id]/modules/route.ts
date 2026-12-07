import {authorizeGuild} from "@/lib/bot-access";
import {prisma} from "@/lib/prisma";
import {customerModules,availableModule} from "@/lib/customer-module-preferences";
import {signalBotChange} from "@/lib/bot-change-signal";
import {NextResponse} from "next/server";
import {z} from "zod";
export const dynamic="force-dynamic";
type C={params:{id:string}};
const keyFor=(id:string)=>"modules:preferences:"+id;
export async function GET(_req:Request,{params}:C){
 const a=await authorizeGuild(params.id,"general");if(!a.ok)return NextResponse.json({error:a.error},{status:a.status});
 const row=await prisma.setting.findUnique({where:{key:keyFor(params.id)}});
 let disabled:string[]=[];
 if(row){try{if(row.category!=="GUILD_MODULE_PREFERENCES"||row.isPublic)throw Error();const v=JSON.parse(row.value);if(!Array.isArray(v.disabled))throw Error();disabled=v.disabled;}catch{return NextResponse.json({error:"Preferencias inválidas"},{status:409});}}
 const plan="sharedPlan" in a?a.sharedPlan:null;
 return NextResponse.json({modules:customerModules.map(([key,label])=>({key,label,available:availableModule(key,plan),enabled:!disabled.includes(key)}))},{headers:{"Cache-Control":"private, no-store"}});
}
export async function PUT(req:Request,{params}:C){
 const a=await authorizeGuild(params.id,"general");if(!a.ok)return NextResponse.json({error:a.error},{status:a.status});
 if(![new URL(req.url).origin,"https://axyon.es","https://www.axyon.es"].includes(req.headers.get("origin")||""))return NextResponse.json({error:"Origen no permitido"},{status:403});
 const p=z.object({disabled:z.array(z.string()).max(customerModules.length)}).safeParse(await req.json().catch(()=>null));
 if(!p.success||p.data.disabled.some(k=>!customerModules.some(m=>m[0]===k)))return NextResponse.json({error:"Preferencias inválidas"},{status:400});
 const key=keyFor(params.id),plan="sharedPlan" in a?a.sharedPlan:null;
 const permitted=customerModules.filter(([k])=>availableModule(k,plan)).map(([k])=>k as string);
 if(p.data.disabled.some(k=>!permitted.includes(k)))return NextResponse.json({error:"Módulo no disponible"},{status:403});
 await prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))::text AS locked`;
  const old=await tx.setting.findUnique({where:{key}});let previous:string[]=[];
  if(old){if(old.category!=="GUILD_MODULE_PREFERENCES"||old.isPublic)throw Error("Invalid preference record");previous=JSON.parse(old.value).disabled;}
  const value=JSON.stringify({disabled:Array.from(new Set([...previous.filter(k=>!permitted.includes(k)),...p.data.disabled])).sort()});
  await tx.setting.upsert({where:{key},create:{key,value,category:"GUILD_MODULE_PREFERENCES",isPublic:false},update:{value}});
 });
 await signalBotChange(params.id,"modules");
 return NextResponse.json({success:true});
}
