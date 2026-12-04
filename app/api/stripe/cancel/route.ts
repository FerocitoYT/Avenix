import {NextResponse} from "next/server";
import {createHash} from "node:crypto";
import {z} from "zod";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {stripe} from "@/lib/stripe";
export const dynamic="force-dynamic";
const returnUrl="https://www.axyon.es/dashboard/facturacion";
const fail=(status:number,error:string)=>NextResponse.json({error},{status});
export async function POST(req:Request){
 const origin=req.headers.get("origin");
 if(!origin||!["https://www.axyon.es","https://axyon.es"].includes(origin))return fail(403,"ORIGIN");
 const user=await getCurrentUser();if(!user)return fail(401,"AUTH");
 const p=z.object({subscriptionId:z.string().min(1).max(100),locale:z.enum(["es","en"]).default("es")}).safeParse(await req.json().catch(()=>null));if(!p.success)return fail(400,"INVALID");
 if(!process.env.STRIPE_SECRET_KEY)return fail(503,"UNAVAILABLE");
 try{
 const sub=await prisma.subscription.findFirst({where:{id:p.data.subscriptionId,userId:user.id},include:{service:{include:{botInstance:true}}}});
 if(!sub?.stripeSubscriptionId||!sub.stripeCustomerId)return fail(409,"NO_STRIPE");
 const remote=await stripe.subscriptions.retrieve(sub.stripeSubscriptionId);
 const customer=typeof remote.customer==="string"?remote.customer:remote.customer.id;
 if(customer!==sub.stripeCustomerId)return fail(403,"AUTH");
 if(!["active","trialing","past_due","unpaid"].includes(remote.status))return fail(409,"INACTIVE");
 const cancellation:{subscription:string;retention?:{type:"coupon_offer";coupon_offer:{coupon:string}}}={subscription:remote.id};
 // Monthly single-price custom bots only; never stack promotions or discount annual plans.
 const item=remote.items.data.length===1?remote.items.data[0]:null;
 if(process.env.AXYON_RETENTION_ENABLED==="true"&&sub.service?.serviceType==="DISCORD_BOT"&&sub.service.status==="ACTIVE"&&sub.service.botInstance?.botClientId&&sub.service.botInstance.botClientId!=="1574356743125729351"&&sub.interval==="MONTH"&&remote.status==="active"&&!remote.cancel_at_period_end&&!remote.schedule&&item?.price.recurring?.interval==="month"&&item.price.recurring.interval_count===1&&item.price.currency==="eur"&&item.price.unit_amount===sub.amountCents&&item.quantity===1&&!remote.discount&&!remote.discounts?.length&&!item.discounts?.length){
  try{
   const product=typeof item.price.product==="string"?item.price.product:item.price.product.id;
   const couponId="axyon-retention-"+createHash("sha256").update(user.id).digest("hex").slice(0,40);
   let coupon;
   try{coupon=await stripe.coupons.retrieve(couponId);}catch(e){
    if((e as {code?:string})?.code!=="resource_missing")throw e;
    coupon=await stripe.coupons.create({id:couponId,name:"Axyon · 50% / 2 months",percent_off:50,duration:"repeating",duration_in_months:2,max_redemptions:1,applies_to:{products:[product]},metadata:{axyonUserId:user.id,purpose:"retention"}},{idempotencyKey:couponId});
   }
   if(coupon.valid&&coupon.times_redeemed===0&&coupon.max_redemptions===1&&coupon.percent_off===50&&coupon.duration==="repeating"&&coupon.duration_in_months===2&&coupon.metadata?.axyonUserId===user.id)cancellation.retention={type:"coupon_offer",coupon_offer:{coupon:coupon.id}};
  }catch{console.warn("[Retention] Offer unavailable; cancellation remains available");}
 }
 const params={customer,return_url:returnUrl,locale:p.data.locale,flow_data:{type:"subscription_cancel" as const,subscription_cancel:cancellation,after_completion:{type:"redirect" as const,redirect:{return_url:returnUrl}}}};
 let session;
 try{session=await stripe.billingPortal.sessions.create(params);}catch(e){
  if(!cancellation.retention)throw e;
  delete cancellation.retention;
  session=await stripe.billingPortal.sessions.create(params);
 }
 return NextResponse.json({url:session.url},{headers:{"Cache-Control":"no-store"}});
 }catch{console.error("[Retention] Unable to create cancellation session");return fail(502,"UNAVAILABLE");}
}
