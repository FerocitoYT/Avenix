import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {getCurrentUser} from "@/lib/auth";
import {campaignKey,campaignCategory,parseCampaign,campaignSchema,defaultCampaign} from "@/lib/site-campaign";
import {randomUUID} from "node:crypto";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(){try{const u=await getCurrentUser();if(u?.role!=="ADMIN")return reply({error:"AUTH"},403);
 const r=await prisma.setting.findUnique({where:{key:campaignKey}});
 return reply({campaign:r&&r.category===campaignCategory&&!r.isPublic?parseCampaign(r.value):null,defaults:defaultCampaign});
 }catch{return reply({error:"LOAD_FAILED"},500);}}
export async function PUT(req:Request){try{
 if(!["https://www.axyon.es","https://axyon.es"].includes(req.headers.get("origin")||""))return reply({error:"ORIGIN"},403);
 const u=await getCurrentUser();if(u?.role!=="ADMIN")return reply({error:"AUTH"},403);
 const p=campaignSchema.safeParse(await req.json().catch(()=>null));if(!p.success)return reply({error:"INVALID",issues:p.error.issues.map(i=>i.message)},400);
 const saved=await prisma.$transaction(async tx=>{
 const current=await tx.setting.findUnique({where:{key:campaignKey}});
 const old=current&&current.category===campaignCategory&&!current.isPublic?parseCampaign(current.value):null;
 const contentChanged=!old||(["kind","titleEs","titleEn","bodyEs","bodyEn","ctaEs","ctaEn","href","startsAt","endsAt"] as const).some(k=>old[k]!==p.data[k]);
 const c={...p.data,id:contentChanged?randomUUID():old!.id,updatedAt:Date.now()};
 await tx.setting.upsert({where:{key:campaignKey},create:{key:campaignKey,category:campaignCategory,isPublic:false,value:JSON.stringify(c)},update:{category:campaignCategory,isPublic:false,value:JSON.stringify(c)}});
 await tx.auditLog.create({data:{userId:u.id,action:"SITE_CAMPAIGN_UPDATED",entityType:"CAMPAIGN",entityId:c.id,detailsJson:{enabled:c.enabled,kind:c.kind}}});return c;
 });
 return reply({campaign:saved});
 }catch{return reply({error:"SAVE_FAILED"},500);}}
