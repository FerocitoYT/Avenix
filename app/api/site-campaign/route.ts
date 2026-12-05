import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {campaignKey,campaignCategory,parseCampaign,campaignActive} from "@/lib/site-campaign";
export const dynamic="force-dynamic";
export async function GET(){try{
 const row=await prisma.setting.findUnique({where:{key:campaignKey}});
 const c=row&&row.category===campaignCategory&&!row.isPublic?parseCampaign(row.value):null;
 if(!c||!campaignActive(c))return NextResponse.json({campaign:null},{headers:{"Cache-Control":"no-store"}});
 const {id,kind,titleEs,titleEn,bodyEs,bodyEn,ctaEs,ctaEn,href,endsAt}=c;
 return NextResponse.json({campaign:{id,kind,titleEs,titleEn,bodyEs,bodyEn,ctaEs,ctaEn,href,endsAt}},{headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({campaign:null},{headers:{"Cache-Control":"no-store"}});}}
