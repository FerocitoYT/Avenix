import {authorizeGuild} from "@/lib/bot-access";
import {prisma} from "@/lib/prisma";
import {NextResponse} from "next/server";
import {z} from "zod";
export const dynamic="force-dynamic";
type C={params:{id:string}};
const snow=z.string().regex(/^\d{17,22}$/);
const schema=z.object({enabled:z.boolean(),consent:z.boolean(),routes:z.array(z.object({source:snow,target:snow,language:z.enum(["ES","EN-US","EN-GB","FR","DE","IT","PT-PT","PT-BR","JA","KO","ZH","NL","PL","RU","UK"])})).max(10).refine(r=>r.every(x=>x.source!==x.target)&&new Set(r.map(x=>x.source+":"+x.target)).size===r.length,"Rutas repetidas o iguales")}).refine(c=>!c.enabled||c.consent&&c.routes.length>0,"Confirma el aviso de privacidad y añade una ruta");
export async function GET(_req:Request,{params}:C){const a=await authorizeGuild(params.id);if(!a.ok)return NextResponse.json({error:a.error},{status:a.status});const row=await prisma.setting.findUnique({where:{key:"translation:config:"+params.id}});const status=await prisma.setting.findUnique({where:{key:"translation:status:"+params.id}});return NextResponse.json({config:row?JSON.parse(row.value):{enabled:false,consent:false,routes:[]},status:status?JSON.parse(status.value):null});}
export async function PUT(req:Request,{params}:C){const a=await authorizeGuild(params.id);if(!a.ok)return NextResponse.json({error:a.error},{status:a.status});const origin=req.headers.get("origin");if(!origin||![new URL(req.url).origin,"https://axyon.es","https://www.axyon.es"].includes(origin))return NextResponse.json({error:"Origen no permitido"},{status:403});const p=schema.safeParse(await req.json().catch(()=>null));if(!p.success)return NextResponse.json({error:p.error.issues.map(i=>i.message).join("; ")},{status:400});const key="translation:config:"+params.id,value=JSON.stringify(p.data);await prisma.setting.upsert({where:{key},create:{key,value,category:"TRANSLATION_CONFIG",isPublic:false},update:{value}});return NextResponse.json({ok:true});}
