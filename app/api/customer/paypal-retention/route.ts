import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {paypalSettings} from "@/lib/paypal-settings";
import {randomUUID} from "node:crypto";
import {z} from "zod";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(req:Request){
 if(!["https://www.axyon.es","https://axyon.es"].includes(req.headers.get("origin")||""))return reply({error:"ORIGIN"},403);
 const user=await getCurrentUser();if(!user)return reply({error:"AUTH"},401);
 const p=z.object({subscriptionId:z.string().min(1).max(100),action:z.enum(["quote","accept","cancel","renew"])}).safeParse(await req.json().catch(()=>null));if(!p.success)return reply({error:"INVALID"},400);
 try{
 const paypal=await paypalSettings();
 const result=await prisma.$transaction(async tx=>{
 await tx.$queryRaw`SELECT pg_advisory_xact_lock(8242092)::text AS locked`;
 const sub=await tx.subscription.findFirst({where:{id:p.data.subscriptionId,userId:user.id},include:{service:{include:{botInstance:true}}}});
 if(!sub?.service?.orderId||sub.stripeSubscriptionId||sub.stripeCustomerId||sub.service.userId!==user.id||sub.service.serviceType!=="DISCORD_BOT"||sub.service.status!=="ACTIVE"||sub.status!=="ACTIVE"||sub.currentPeriodEnd<=new Date())throw Error("INELIGIBLE");
 const proof=await tx.setting.findUnique({where:{key:"paypal:order:"+sub.service.orderId}});
 const paid=await tx.invoice.findFirst({where:{orderId:sub.service.orderId,userId:user.id,status:"PAID",stripePaymentIntentId:{startsWith:"PAYPAL-"}},select:{id:true}});
 if(!proof||proof.isPublic||proof.category!=="PAYMENTS"||!paid)throw Error("INELIGIBLE");
 const key="paypal:retention:"+user.id;
 const row=await tx.setting.findUnique({where:{key}});
 const offer=row?JSON.parse(row.value):null;
 const eligible=process.env.AXYON_RETENTION_ENABLED==="true"&&paypal.enabled&&sub.interval==="MONTH"&&sub.currency==="EUR"&&sub.amountCents===900&&sub.service.monthlyCostCents===900&&sub.service.botInstance?.botClientId!=="1574356743125729351";
 const remaining=offer?.subscriptionId===sub.id?Math.max(0,2-Number(offer.used)):0;
 if(p.data.action==="quote")return {eligible:eligible&&!row&&!sub.cancelAtPeriodEnd,remaining,normal:900,discount:450};
 if(p.data.action==="cancel"){
 await tx.subscription.update({where:{id:sub.id},data:{cancelAtPeriodEnd:true}});
 return {cancelled:true};
 }
 if(!eligible)throw Error("INELIGIBLE");
 if(p.data.action==="accept"){
 if(sub.cancelAtPeriodEnd||row)throw Error("INELIGIBLE");
 await tx.setting.create({data:{key,category:"PAYMENTS",isPublic:false,value:JSON.stringify({subscriptionId:sub.id,used:0})}});
 }else if(!remaining||sub.cancelAtPeriodEnd)throw Error("INELIGIBLE");
 const reservation=await tx.setting.findUnique({where:{key:"paypal:retention-pending:"+sub.id}});
 let order=reservation?await tx.order.findUnique({where:{id:reservation.value}}):null;
 if(!order||order.status!=="PENDING"){
 order=await tx.order.create({data:{orderNumber:"AVX-R-"+randomUUID(),userId:user.id,status:"PENDING",totalAmountCents:450,currency:"EUR",notes:"PayPal retention renewal"}});
 await tx.setting.create({data:{key:"paypal:order:"+order.id,category:"PAYMENTS",isPublic:false,value:JSON.stringify({receiver:paypal.email,amount:450,currency:"EUR",planId:"price-bot-monthly",retentionSubscriptionId:sub.id})}});
 await tx.setting.upsert({where:{key:"paypal:retention-pending:"+sub.id},create:{key:"paypal:retention-pending:"+sub.id,value:order.id,category:"PAYMENTS",isPublic:false},update:{value:order.id}});
 }
 const expected=await tx.setting.findUniqueOrThrow({where:{key:"paypal:order:"+order.id}});const data=JSON.parse(expected.value);
 const params=new URLSearchParams({cmd:"_xclick",business:data.receiver,item_name:"Axyon - monthly retention renewal",item_number:order.orderNumber,amount:"4.50",currency_code:"EUR",no_shipping:"1",notify_url:"https://www.axyon.es/api/webhooks/paypal",return:"https://www.axyon.es/dashboard/facturacion",cancel_return:"https://www.axyon.es/dashboard/facturacion",charset:"utf-8"});
 return {url:"https://www.paypal.com/cgi-bin/webscr?"+params};
 });
 return reply(result);
 }catch(e){return reply({error:e instanceof Error&&e.message==="INELIGIBLE"?"INELIGIBLE":"UNAVAILABLE"},409);}
}
