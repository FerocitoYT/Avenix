import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {getCurrentUser} from "@/lib/auth";
import {bannerKey,bannerCategory,parseBanners,defaultBanners,bannersSchema} from "@/lib/site-banners";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(){try{if((await getCurrentUser())?.role!=="ADMIN")return reply({error:"AUTH"},403);const r=await prisma.setting.findUnique({where:{key:bannerKey}});return reply({config:r&&r.category===bannerCategory&&!r.isPublic?parseBanners(r.value)||defaultBanners:defaultBanners});}catch{return reply({error:"LOAD"},500);}}
export async function PUT(req:Request){try{
 if(!["https://www.axyon.es","https://axyon.es"].includes(req.headers.get("origin")||""))return reply({error:"ORIGIN"},403);
 const u=await getCurrentUser();if(u?.role!=="ADMIN")return reply({error:"AUTH"},403);
 const p=bannersSchema.safeParse(await req.json().catch(()=>null));if(!p.success)return reply({error:"INVALID",issues:p.error.issues.map(i=>i.message)},400);
 await prisma.$transaction(async tx=>{await tx.setting.upsert({where:{key:bannerKey},create:{key:bannerKey,category:bannerCategory,isPublic:false,value:JSON.stringify(p.data)},update:{category:bannerCategory,isPublic:false,value:JSON.stringify(p.data)}});await tx.auditLog.create({data:{userId:u.id,action:"SITE_BANNERS_UPDATED",entityType:"CAMPAIGN",entityId:bannerKey,detailsJson:{enabled:p.data.enabled,count:p.data.items.length,intervalSeconds:p.data.intervalSeconds}}});});
 return reply({config:p.data});
 }catch{return reply({error:"SAVE"},500);}}
