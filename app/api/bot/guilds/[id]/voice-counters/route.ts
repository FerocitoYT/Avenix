import {authorizeGuild} from "@/lib/bot-access";
import {prisma} from "@/lib/prisma";
import {NextResponse} from "next/server";
import {counterKey,countersSchema,syncCounters} from "@/lib/voice-counters";
export const dynamic="force-dynamic";
export const maxDuration=60;
type C={params:{id:string}};
const fail=(status:number,error:string)=>NextResponse.json({error},{status});
export async function GET(_req:Request,{params}:C){const a=await authorizeGuild(params.id);if(!a.ok)return fail(a.status,a.error);const row=await prisma.setting.findUnique({where:{key:counterKey(params.id)}});const status=await prisma.setting.findUnique({where:{key:"voice:counters-status:"+params.id}});return NextResponse.json({counters:row?JSON.parse(row.value):[],status:status?JSON.parse(status.value):null});}
export async function PUT(req:Request,{params}:C){const a=await authorizeGuild(params.id);if(!a.ok)return fail(a.status,a.error);const origin=req.headers.get("origin");if(!origin||(origin!==new URL(req.url).origin&&origin!=="https://www.axyon.es"&&origin!=="https://axyon.es"))return fail(403,"Origen no permitido");const p=countersSchema.safeParse(await req.json().catch(()=>null));if(!p.success)return fail(400,"Configuración inválida");const key=counterKey(params.id),value=JSON.stringify(p.data);await prisma.setting.upsert({where:{key},create:{key,value,category:"VOICE_COUNTERS",isPublic:false},update:{value}});return NextResponse.json({ok:true});}
export async function POST(req:Request,{params}:C){const a=await authorizeGuild(params.id);if(!a.ok)return fail(a.status,a.error);const origin=req.headers.get("origin");if(!origin||(origin!==new URL(req.url).origin&&origin!=="https://www.axyon.es"&&origin!=="https://axyon.es"))return fail(403,"Origen no permitido");try{const row=await prisma.setting.findUnique({where:{key:counterKey(params.id)}});return NextResponse.json({results:await syncCounters(params.id,countersSchema.parse(row?JSON.parse(row.value):[]))});}catch{return fail(503,"No se pudo sincronizar. Revisa permisos y credenciales.");}}
