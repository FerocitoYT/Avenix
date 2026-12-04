import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {creemReady,creemProduct,createCreemCheckout} from "@/lib/creem";
import {randomUUID} from "node:crypto";
import {z} from "zod";
export const dynamic="force-dynamic";
async function admin(){const u=await getCurrentUser();return u?prisma.user.findFirst({where:{id:u.id,isActive:true,role:"ADMIN"},select:{id:true,email:true}}):null;}
export async function GET(){if(!await admin())return NextResponse.json({error:"AUTH"},{status:403});return NextResponse.json({ready:creemReady(),mode:"test",monthly:!!creemProduct("price-bot-monthly"),annual:!!creemProduct("price-bot-annual"),liveFulfillment:false});}
export async function POST(req:Request){
 if(!["https://www.axyon.es","https://axyon.es"].includes(req.headers.get("origin")||""))return NextResponse.json({error:"ORIGIN"},{status:403});
 const u=await admin();if(!u)return NextResponse.json({error:"AUTH"},{status:403});
 const p=z.object({plan:z.enum(["price-bot-monthly","price-bot-annual"])}).safeParse(await req.json().catch(()=>null));
 if(!p.success)return NextResponse.json({error:"INVALID"},{status:400});
 const productId=creemProduct(p.data.plan);if(!creemReady()||!productId)return NextResponse.json({error:"NOT_CONFIGURED"},{status:503});
 try{
 const orderId="test_"+randomUUID();
 const checkout=await createCreemCheckout({productId,orderId,orderNumber:orderId,userId:u.id,email:u.email});
 await prisma.setting.create({data:{key:"creem:test:order:"+orderId,category:"PAYMENTS",isPublic:false,value:JSON.stringify({checkoutId:checkout.id,userId:u.id,productId,plan:p.data.plan})}});
 return NextResponse.json({url:checkout.url,test:true});
 }catch{return NextResponse.json({error:"CHECKOUT_FAILED"},{status:502});}
}
