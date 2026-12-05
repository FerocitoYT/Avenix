import {prisma} from "@/lib/prisma";
import {creemLiveRequest} from "@/lib/creem";
import {processCreemLiveEvent} from "@/lib/creem-live";
import {createHash} from "node:crypto";
const id=(v:any,prefix:string)=>{const s=typeof v==="string"?v:v?.id;return typeof s==="string"&&s.startsWith(prefix)&&/^[A-Za-z0-9_]{5,100}$/.test(s)?s:"";};
const eventId=(key:string)=>"reconcile_"+createHash("sha256").update(key).digest("hex");
export async function reconcileCreemOrder(orderId:string,userId?:string){
 const order=await prisma.order.findFirst({where:{id:orderId,...(userId?{userId}:{})}});
 if(!order)return "NOT_FOUND";
 if(order.status==="COMPLETED")return "ALREADY_COMPLETED";
 if(order.status!=="PENDING")return "REVIEW";
 const row=await prisma.setting.findUnique({where:{key:"creem:live:order:"+order.id}});
 if(!row||row.category!=="PAYMENTS"||row.isPublic)return "NOT_CREEM";
 const expected=JSON.parse(row.value);
 if(expected.userId!==order.userId||expected.amount!==order.totalAmountCents||!id(expected.checkoutId,"ch_"))return "REVIEW";
 const c=await creemLiveRequest("checkouts?checkout_id="+encodeURIComponent(expected.checkoutId));
 if(c.id!==expected.checkoutId||!["prod","live"].includes(c.mode)||c.request_id!==order.id||c.metadata?.orderId!==order.id||c.metadata?.userId!==order.userId||id(c.product,"prod_")!==expected.productId)return "REVIEW";
 if(c.status!=="completed")return "PENDING";
 const remote=id(c.subscription,"sub_"),customer=id(c.customer,"cust_"),remoteOrder=id(c.order,"ord_");
 if(!remote||!customer||!remoteOrder||c.order?.status!=="paid"||c.order?.currency!=="EUR"||c.order?.amount_paid!==expected.amount)return "REVIEW";
 const s=await creemLiveRequest("subscriptions?subscription_id="+encodeURIComponent(remote));
 if(s.id!==remote||!["prod","live"].includes(s.mode)||s.status!=="active"||id(s.customer,"cust_")!==customer||id(s.product,"prod_")!==expected.productId)return "REVIEW";
 const txn=id(s.last_transaction_id,"tran_");if(!txn)return "REVIEW";
 const p=await creemLiveRequest("transactions?transaction_id="+encodeURIComponent(txn));
 const paidAt=Number(p.created_at)||Date.parse(p.created_at);
 // Only recover the original paid checkout, never infer missing renewal history.
 if(p.id!==txn||!["prod","live"].includes(p.mode)||p.status!=="paid"||p.currency!=="EUR"||p.amount_paid!==expected.amount||id(p.order,"ord_")!==remoteOrder||id(p.customer,"cust_")!==customer||id(p.subscription,"sub_")!==remote||!Number.isFinite(paidAt)||paidAt<=0||paidAt>Date.now()+60000||Date.parse(s.current_period_end_date)<=Date.now())return "REVIEW";
 await processCreemLiveEvent({id:eventId("checkout:"+c.id),eventType:"checkout.completed",created_at:paidAt,object:c});
 await processCreemLiveEvent({id:eventId("paid:"+txn),eventType:"subscription.paid",created_at:paidAt,object:s});
 const fresh=await prisma.order.findUnique({where:{id:order.id},select:{status:true}});
 return fresh?.status==="COMPLETED"?"RECOVERED":"REVIEW";
}
