import {prisma} from "@/lib/prisma";
import {creemTestRequest} from "@/lib/creem";
import {createHash} from "node:crypto";
const id=(v:any,prefix:string):string|null=>{const s=typeof v==="string"?v:v?.id;return typeof s==="string"&&s.startsWith(prefix)&&/^[A-Za-z0-9_]{5,100}$/.test(s)?s:null;};
const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
export async function processCreemTestEvent(e:any){
 const o=e.object,eventKey="creem:test:event:"+digest(e.id);
 const existing=await prisma.setting.findUnique({where:{key:eventKey}});
 if(existing)return JSON.parse(existing.value);
 const checkout=e.eventType==="checkout.completed";
 const financial=["refund.created","dispute.created"].includes(e.eventType);
 const subscriptionId=id(checkout||financial?o.subscription:o,"sub_");
 const customerId=id(o.customer,"cust_");
 const productId=id(o.product,"prod_");
 let binding:any=null,orderId:string|null=null,transaction:any=null;
 if(checkout){
  orderId=typeof o.request_id==="string"?o.request_id:null;
  if(orderId?.startsWith("test_")){
   const row=await prisma.setting.findUnique({where:{key:"creem:test:order:"+orderId}});
   if(row&&!row.isPublic&&row.category==="PAYMENTS"){
    const expected=JSON.parse(row.value);
    const amount=expected.plan==="price-bot-monthly"?900:expected.plan==="price-bot-annual"?7000:0;
    if(subscriptionId&&customerId&&productId===expected.productId&&o.id===expected.checkoutId&&o.metadata?.orderId===orderId&&o.metadata?.userId===expected.userId&&o.order?.status==="paid"&&id(o.order.product,"prod_")===productId&&o.order.currency==="EUR"&&(o.order.amount_paid??o.order.amount)===amount&&amount>0)binding={orderId,userId:expected.userId,productId,customerId,subscriptionId,plan:expected.plan,amount};
   }
  }
 }else if(subscriptionId){
  const row=await prisma.setting.findUnique({where:{key:"creem:test:subscription:"+subscriptionId}});
  if(row&&!row.isPublic&&row.category==="CREEM_TEST_SUBSCRIPTION"){
   const v=JSON.parse(row.value);
   if(v.customerId===customerId&&(financial||v.productId===productId))binding=v;
  }
  if(binding&&e.eventType==="subscription.paid"){
   const txnId=id(o.last_transaction_id,"tran_");
   if(txnId)transaction=await creemTestRequest("transactions?transaction_id="+encodeURIComponent(txnId));
   if(!transaction||transaction.mode!=="test"||transaction.status!=="paid"||id(transaction.subscription,"sub_")!==subscriptionId||id(transaction.customer,"cust_")!==customerId||transaction.currency!=="EUR"||transaction.amount_paid!==binding.amount)throw Error("TRANSACTION_MISMATCH");
  }
 }
 // A paid event can arrive before checkout.completed; request retry rather than acknowledge lost renewal.
 if(!binding&&e.eventType==="subscription.paid")throw Error("UNBOUND_SUBSCRIPTION");
 return prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(8242093)::text AS locked`;
  const prior=await tx.setting.findUnique({where:{key:eventKey}});if(prior)return JSON.parse(prior.value);
  const result={eventType:e.eventType,objectId:id(o.id,"ch_")||subscriptionId,matched:!!binding,at:Date.now()};
  if(binding&&subscriptionId){
   const key="creem:test:subscription:"+subscriptionId;
   const row=await tx.setting.findUnique({where:{key}});
   const current=row?JSON.parse(row.value):null;
   if(current&&(current.userId!==binding.userId||current.customerId!==binding.customerId||current.productId!==binding.productId||current.orderId!==binding.orderId))throw Error("BINDING_CONFLICT");
   const next={...(current||binding),state:current?.state||"CHECKOUT_CONFIRMED",periodEnd:current?.periodEnd||null,lastEventAt:current?.lastEventAt||0};
   const eventAt=Number(e.created_at)||Date.parse(e.created_at)||0;
   if(e.eventType==="subscription.paid"){
    const end=Date.parse(o.current_period_end_date),start=Date.parse(o.current_period_start_date);
    if(!Number.isFinite(end)||!Number.isFinite(start)||end<=start)throw Error("INVALID_PERIOD");
    const txnKey="creem:test:transaction:"+digest(transaction.id);
    if(!await tx.setting.findUnique({where:{key:txnKey}})){
     await tx.setting.create({data:{key:txnKey,category:"CREEM_TEST_TRANSACTION",isPublic:false,value:JSON.stringify({subscriptionId,amount:transaction.amount_paid,currency:"EUR",periodEnd:end})}});
     if(eventAt>=next.lastEventAt&&end>=Number(next.periodEnd||0)){next.state="PAID";next.periodEnd=end;next.lastEventAt=eventAt;}
    }
   }else if(eventAt>=next.lastEventAt&&["subscription.canceled","subscription.expired","subscription.paused","refund.created","dispute.created"].includes(e.eventType)){
    next.state=({"subscription.canceled":"CANCELED","subscription.expired":"EXPIRED","subscription.paused":"PAUSED","refund.created":"REFUND_REVIEW","dispute.created":"DISPUTE_REVIEW"} as Record<string,string>)[e.eventType];
    next.lastEventAt=eventAt;
   }
   const value=JSON.stringify(next);
   await tx.setting.upsert({where:{key},create:{key,value,category:"CREEM_TEST_SUBSCRIPTION",isPublic:false},update:{value}});
  }
  await tx.setting.create({data:{key:eventKey,category:"CREEM_TEST_EVENT",isPublic:false,value:JSON.stringify(result)}});
  return result;
 });
}
