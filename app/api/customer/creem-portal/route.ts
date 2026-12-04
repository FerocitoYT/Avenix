import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {creemLiveRequest,trustedCreemUrl} from "@/lib/creem";
import {z} from "zod";
export const dynamic="force-dynamic";
export async function POST(req:Request){
 if(!["https://www.axyon.es","https://axyon.es"].includes(req.headers.get("origin")||""))return NextResponse.json({error:"ORIGIN"},{status:403});
 const u=await getCurrentUser();if(!u)return NextResponse.json({error:"AUTH"},{status:401});
 const p=z.object({subscriptionId:z.string().min(1).max(100)}).safeParse(await req.json().catch(()=>null));if(!p.success)return NextResponse.json({error:"INVALID"},{status:400});
 try{
 const sub=await prisma.subscription.findFirst({where:{id:p.data.subscriptionId,userId:u.id}});if(!sub)return NextResponse.json({error:"AUTH"},{status:403});
 const map=await prisma.setting.findUnique({where:{key:"creem:local:"+sub.id}});
 const row=map&&!map.isPublic?await prisma.setting.findUnique({where:{key:"creem:live:subscription:"+map.value}}):null;
 const v=row&&!row.isPublic&&row.category==="CREEM_LIVE_SUBSCRIPTION"?JSON.parse(row.value):null;
 if(!v||v.userId!==u.id||v.localSubscriptionId!==sub.id||!/^cust_[A-Za-z0-9]+$/.test(v.customerId))return NextResponse.json({error:"AUTH"},{status:403});
 const portal=await creemLiveRequest("customers/billing",{customer_id:v.customerId});
 return NextResponse.json({url:trustedCreemUrl(portal.customer_portal_link)},{headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({error:"PORTAL_FAILED"},{status:502});}
}
