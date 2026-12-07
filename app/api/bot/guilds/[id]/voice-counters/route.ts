import {validationMessage} from "@/lib/voice-validation";
import {licensedBot} from "@/lib/licensed-bot";
import {decryptSecret} from "@/lib/crypto";
import {authorizeGuild} from "@/lib/bot-access";
import {prisma} from "@/lib/prisma";
import {NextResponse} from "next/server";
import {counterKey,countersSchema} from "@/lib/voice-counters";
export const dynamic="force-dynamic";
export const maxDuration=60;
type C={params:{id:string}};
const fail=(status:number,error:string)=>NextResponse.json({error},{status});
export async function GET(_req:Request,{params}:C){const a=await authorizeGuild(params.id,"counters");if(!a.ok)return fail(a.status,a.error);const scope=await licensedBot(params.id);if(!scope)return fail(409,"Servidor sin instancia exclusiva");const row=await prisma.setting.findUnique({where:{key:counterKey(params.id)+":"+scope.id}});const status=await prisma.setting.findUnique({where:{key:"voice:counters-status:"+params.id+":"+scope.id}});return NextResponse.json({counters:row?JSON.parse(row.value):[],status:status?JSON.parse(status.value):null});}
export async function PUT(req:Request,{params}:C){const a=await authorizeGuild(params.id,"counters");if(!a.ok)return fail(a.status,a.error);const scope=await licensedBot(params.id);if(!scope)return fail(409,"Servidor sin instancia exclusiva");const origin=req.headers.get("origin");if(!origin||(origin!==new URL(req.url).origin&&origin!=="https://www.axyon.es"&&origin!=="https://axyon.es"))return fail(403,"Origen no permitido");const p=countersSchema.safeParse(await req.json().catch(()=>null));if(!p.success)return fail(400,validationMessage(p.error.issues));const key=counterKey(params.id)+":"+scope.id,value=JSON.stringify(p.data);await prisma.setting.upsert({where:{key},create:{key,value,category:"VOICE_COUNTERS",isPublic:false},update:{value}});return NextResponse.json({ok:true});}
export async function POST(req:Request,{params}:C){const a=await authorizeGuild(params.id,"counters");if(!a.ok)return fail(a.status,a.error);const scope=await licensedBot(params.id);if(!scope)return fail(409,"Servidor sin instancia exclusiva");const origin=req.headers.get("origin");if(!origin||(origin!==new URL(req.url).origin&&origin!=="https://www.axyon.es"&&origin!=="https://axyon.es"))return fail(403,"Origen no permitido");try{const body=await req.json().catch(()=>null);if(body?.action==="CREATE_CHANNEL"||body?.action==="MOVE_CHANNEL"){if(body.action==="CREATE_CHANNEL"&&(typeof body.name!=="string"||!body.name.trim()||body.name.length>100))return fail(400,"Nombre inválido");if(body.categoryId!==undefined&&body.categoryId!==null&&(typeof body.categoryId!=="string"||!/^\d{17,22}$/.test(body.categoryId)))return fail(400,"Categoría inválida");const bot=await licensedBot(params.id);if(!bot?.configuration?.tokenSecretRef)return fail(403,"Bot no disponible");const headers={Authorization:"Bot "+decryptSecret(bot.configuration.tokenSecretRef),"Content-Type":"application/json"};
const guildUrl="https://discord.com/api/v10/guilds/"+params.id+"/channels";
const listing=await fetch(guildUrl,{headers,cache:"no-store",signal:AbortSignal.timeout(7000)});if(!listing.ok)return fail(502,"No se pudieron consultar los canales");
const channels=await listing.json() as {id:string;type:number;parent_id?:string|null;permission_overwrites?:{id:string;type:number;allow:string;deny:string}[]}[];
const category=channels.find(c=>c.id===body.categoryId&&c.type===4);
if(body.categoryId&&!category)return fail(400,"La categoría no pertenece a este servidor");
const moving=body.action==="MOVE_CHANNEL";
const existing=moving?channels.find(c=>c.id===body.channelId&&c.type===2):undefined;
if(moving&&!existing)return fail(400,"El canal de voz no pertenece a este servidor");
const overwrites=category?.permission_overwrites?.map(o=>({...o}))||[];
if(!moving&&body.infoOnly===true){const everyone=overwrites.find(o=>o.id===params.id&&o.type===0);if(everyone){everyone.allow=(BigInt(everyone.allow)&~BigInt(1048576)).toString();everyone.deny=(BigInt(everyone.deny)|BigInt(1048576)).toString();}else overwrites.push({id:params.id,type:0,allow:"0",deny:"1048576"});}
const payload=moving?{parent_id:body.categoryId||null,lock_permissions:false}:{name:body.name.trim(),type:2,parent_id:body.categoryId||null,permission_overwrites:overwrites};
const r=await fetch(moving?"https://discord.com/api/v10/channels/"+existing!.id:guildUrl,{method:moving?"PATCH":"POST",headers,body:JSON.stringify(payload),signal:AbortSignal.timeout(7000)});if(!r.ok)return fail(502,"Discord respondió "+r.status);const channel=await r.json();return NextResponse.json({channelId:channel.id,categoryId:channel.parent_id??null});}const row=await prisma.setting.findUnique({where:{key:counterKey(params.id)+":"+scope.id}});return NextResponse.json({results:countersSchema.parse(row?JSON.parse(row.value):[]).filter(c=>c.enabled).map(c=>({channelId:c.channelId,status:"Pendiente de sincronización por el bot"}))});}catch{return fail(503,"No se pudo sincronizar. Revisa permisos y credenciales.");}}
