import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {creemReady,creemProduct,createCreemCheckout,creemTestPortal} from "@/lib/creem";
import {randomUUID} from "node:crypto";
import {z} from "zod";
export const dynamic="force-dynamic";
async function admin(){const u=await getCurrentUser();return u?prisma.user.findFirst({where:{id:u.id,isActive:true,role:"ADMIN"},select:{id:true,email:true}}):null;}
export async function GET(){const u=await admin();if(!u)return NextResponse.json({error:"AUTH"},{status:403});const rows=await prisma.setting.findMany({where:{category:"CREEM_TEST_SUBSCRIPTION",isPublic:false},orderBy:{updatedAt:"desc"},take:100});const subscriptions=rows.flatMap(r=>{try{const v=JSON.parse(r.value);return v.userId===u.id?[{id:v.subscriptionId,plan:v.plan,state:v.state,periodEnd:v.periodEnd}]:[];}catch{return [];}});return NextResponse.json({ready:creemReady(),mode:"test",monthly:!!creemProduct("price-bot-monthly"),annual:!!creemProduct("price-bot-annual"),liveFulfillment:false,subscriptions},{headers:{"Cache-Control":"no-store"}});}
export async function POST(req:Request){
 if(!["https://www.axyon.es","https://axyon.es"].includes(req.headers.get("origin")||""))return NextResponse.json({error:"ORIGIN"},{status:403});
 const u=await admin();if(!u)return NextResponse.json({error:"AUTH"},{status:403});
 const raw=await req.json().catch(()=>null);
 if(raw?.action==="portal"){
  const parsed=z.string().regex(/^sub_[A-Za-z0-9]+$/).safeParse(raw.subscriptionId);if(!parsed.success)return NextResponse.json({error:"INVALID"},{status:400});
  try{const row=await prisma.setting.findUnique({where:{key:"creem:test:subscription:"+parsed.data}});const v=row&&!row.isPublic&&row.category==="CREEM_TEST_SUBSCRIPTION"?JSON.parse(row.value):null;if(!v||v.userId!==u.id)return NextResponse.json({error:"AUTH"},{status:403});return NextResponse.json({url:await creemTestPortal(v.customerId),test:true});}catch{return NextResponse.json({error:"PORTAL_FAILED"},{status:502});}
 }
 const p=z.object({plan:z.enum(["price-bot-monthly","price-bot-annual"])}).safeParse(raw);
 if(!p.success)return NextResponse.json({error:"INVALID"},{status:400});
 const productId=creemProduct(p.data.plan);if(!creemReady()||!productId)return NextResponse.json({error:"NOT_CONFIGURED"},{status:503});
 try{
 const orderId="test_"+randomUUID();
 const checkout=await createCreemCheckout({productId,orderId,orderNumber:orderId,userId:u.id,email:u.email});
 await prisma.setting.create({data:{key:"creem:test:order:"+orderId,category:"PAYMENTS",isPublic:false,value:JSON.stringify({checkoutId:checkout.id,userId:u.id,productId,plan:p.data.plan})}});
 return NextResponse.json({url:checkout.url,test:true});
 }catch{return NextResponse.json({error:"CHECKOUT_FAILED"},{status:502});}
}
