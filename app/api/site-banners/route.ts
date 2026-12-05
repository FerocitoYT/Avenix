import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {getCurrentUser} from "@/lib/auth";
import {bannerKey,bannerCategory,parseBanners,defaultBanners,activeBanners} from "@/lib/site-banners";
export const dynamic="force-dynamic";
export async function GET(req:Request){
 const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
 try{const placement=new URL(req.url).searchParams.get("placement");
 if(placement!=="HOME"&&placement!=="DASHBOARD")return reply({error:"INVALID"},400);
 if(placement==="DASHBOARD"&&!await getCurrentUser())return reply({error:"AUTH"},401);
 const r=await prisma.setting.findUnique({where:{key:bannerKey}});
 const c=r&&r.category===bannerCategory&&!r.isPublic?parseBanners(r.value)||defaultBanners:defaultBanners;
 return reply({intervalSeconds:c.intervalSeconds,items:activeBanners(c,placement).map(({id,kind,textEs,textEn,ctaEs,ctaEn,href,endsAt})=>({id,kind,textEs,textEn,ctaEs,ctaEn,href,endsAt}))});
 }catch{return reply({intervalSeconds:30,items:[]},503);}
}
