import {queueMail,flushMail,notifyMail} from "@/lib/transactional-mail";
import {prisma} from "@/lib/prisma";
import {creemLiveRequest,creemProduct,trustedCreemUrl,inspectCreemProduct,creemLiveReady,premiumCreemReady} from "@/lib/creem";
import {randomUUID,createHash} from "node:crypto";
const hash=(v:string)=>createHash("sha256").update(v).digest("hex");
const id=(v:any,prefix:string):string=>{const s=typeof v==="string"?v:v?.id;return typeof s==="string"&&s.startsWith(prefix)&&/^[A-Za-z0-9_]{5,100}$/.test(s)?s:"";};
const amountFor=(plan:string)=>plan==="price-bot-monthly"?900:plan==="price-bot-annual"?7000:plan==="price-axyon-premium-monthly"?240:0;
export async function startCreemLiveCheckout(user:{id:string;email:string},plan:string,amount:number){
 if(!creemLiveReady()||(plan==="price-axyon-premium-monthly"&&!premiumCreemReady()))throw Error("CREEM_DISABLED");
 const productId=creemProduct(plan);
 if(!productId||!id(productId,"prod_")||amount!==amountFor(plan)||!amount)throw Error("INVALID_PLAN");
 const product=await inspectCreemProduct(plan);if(!product.ok)throw Error(product.reason);
 const order=await prisma.$transaction(async tx=>{
 const order=await tx.order.create({data:{orderNumber:"AVX-C-"+randomUUID(),userId:user.id,status:"PENDING",totalAmountCents:amount,currency:"EUR",notes:"Creem merchant of record"}});
 await tx.setting.create({data:{key:"creem:live:order:"+order.id,category:"PAYMENTS",isPublic:false,value:JSON.stringify({userId:user.id,productId,plan,amount})}});
 return order;
 });
 const checkout=await creemLiveRequest("checkouts",{product_id:productId,request_id:order.id,units:1,customer:{email:user.email},success_url:"https://www.axyon.es/checkout/success?gateway=creem&order="+encodeURIComponent(order.orderNumber),metadata:{orderId:order.id,userId:user.id}});
 if(!["prod","live"].includes(checkout.mode)||!id(checkout,"ch_"))throw Error("CHECKOUT_MISMATCH");
 const url=trustedCreemUrl(checkout.checkout_url);
 await prisma.setting.update({where:{key:"creem:live:order:"+order.id},data:{value:JSON.stringify({userId:user.id,productId,plan,amount,checkoutId:checkout.id})}});
 await notifyMail({userId:user.id,kind:"pending",reference:order.id});
 return {success:true,orderNumber:order.orderNumber,redirectUrl:url};
}
export async function processCreemLiveEvent(e:any){
 const o=e.object,kind=e.eventType,eventKey="creem:live:event:"+hash(e.id);
 if(await prisma.setting.findUnique({where:{key:eventKey}}))return;
 const checkout=kind==="checkout.completed",financial=["refund.created","dispute.created"].includes(kind);
 const remoteId=id(checkout||financial?o.subscription:o,"sub_");
 if(!remoteId){if(checkout||kind==="subscription.paid")throw Error("MISSING_SUBSCRIPTION");return;}
 const key="creem:live:subscription:"+remoteId;
 const prior=await prisma.setting.findUnique({where:{key}});
 let binding=prior?JSON.parse(prior.value):null;
 if(checkout){
 const orderId=o.request_id;
 if(typeof orderId!=="string")throw Error("MISSING_ORDER");
 const row=await prisma.setting.findUnique({where:{key:"creem:live:order:"+orderId}});
 if(!row||row.isPublic||row.category!=="PAYMENTS")throw Error("UNBOUND_ORDER");
 const v=JSON.parse(row.value);
 if(v.checkoutId!==o.id||o.metadata?.orderId!==orderId||o.metadata?.userId!==v.userId||id(o.product,"prod_")!==v.productId||o.order?.status!=="paid"||o.order?.currency!=="EUR"||id(o.order.product,"prod_")!==v.productId||o.order.amount_paid!==v.amount||!(v.amount===amountFor(v.plan)||(v.plan==="price-axyon-premium-monthly"&&v.amount===200))||!id(o.customer,"cust_"))throw Error("CHECKOUT_MISMATCH");
 binding={...v,orderId,remoteId,customerId:id(o.customer,"cust_")};
 }
 if(!binding){if(kind==="subscription.paid"||financial||["subscription.canceled","subscription.scheduled_cancel","subscription.expired","subscription.unpaid","subscription.paused","subscription.past_due"].includes(kind))throw Error("UNBOUND_SUBSCRIPTION");return;}
 if(id(o.customer,"cust_")!==binding.customerId||(!financial&&id(o.product,"prod_")!==binding.productId))throw Error("BINDING_MISMATCH");
 let payment:any=null,start=0,end=0;
 if(kind==="subscription.paid"){
 const txnId=id(o.last_transaction_id,"tran_");if(!txnId)throw Error("MISSING_TRANSACTION");
 payment=await creemLiveRequest("transactions?transaction_id="+encodeURIComponent(txnId));
 start=Date.parse(o.current_period_start_date);end=Date.parse(o.current_period_end_date);
 if(payment.id!==txnId||!["prod","live"].includes(payment.mode)||payment.status!=="paid"||payment.currency!=="EUR"||payment.amount_paid!==binding.amount||id(payment.subscription,"sub_")!==remoteId||id(payment.customer,"cust_")!==binding.customerId||!Number.isFinite(start)||!Number.isFinite(end)||end<=start||Number(payment.period_start)!==start||Number(payment.period_end)!==end)throw Error("PAYMENT_MISMATCH");
 }
 const eventAt=Number(e.created_at)||Date.parse(e.created_at);if(!Number.isFinite(eventAt)||eventAt<=0)throw Error("INVALID_EVENT_TIME");
 await prisma.$transaction(async tx=>{
 await tx.$queryRaw`SELECT pg_advisory_xact_lock(8242093)::text AS locked`;
 await tx.$queryRaw`SELECT pg_advisory_xact_lock(8242092)::text AS locked`;
 if(await tx.setting.findUnique({where:{key:eventKey}}))return;
 const stored=await tx.setting.findUnique({where:{key}});const current=stored?JSON.parse(stored.value):null;
 if(current&&(current.orderId!==binding.orderId||current.userId!==binding.userId||current.customerId!==binding.customerId||current.productId!==binding.productId))throw Error("BINDING_CONFLICT");
 const next={...(current||binding)};
 if(payment){
 const receiptKey="creem:live:transaction:"+hash(payment.id);
 const receipt=await tx.setting.findUnique({where:{key:receiptKey}});
 if(receipt&&JSON.parse(receipt.value).remoteId!==remoteId)throw Error("TRANSACTION_CONFLICT");
 if(!receipt){
 const order=await tx.order.findUnique({where:{id:next.orderId}});
 if(!order||order.userId!==next.userId||order.currency!=="EUR"||order.totalAmountCents!==next.amount)throw Error("ORDER_MISMATCH");
 if(!next.localSubscriptionId){
 if(order.status!=="PENDING"||await tx.service.findFirst({where:{orderId:order.id}}))throw Error("ORDER_ALREADY_USED");
 const user=await tx.user.findFirst({where:{id:next.userId,isActive:true}});if(!user)throw Error("ACCOUNT_INACTIVE");
 if(end<=Date.now()||next.review||next.lastEventAt>eventAt)throw Error("STALE_PAYMENT");
 const annual=next.plan==="price-bot-annual",premium=next.plan==="price-axyon-premium-monthly",name=premium?"Axyon Premium":annual?"Axyon Bot Anual":"Axyon Bot Mensual";
 const service=await tx.service.create({data:{userId:next.userId,orderId:order.id,name,serviceType:"DISCORD_BOT",status:"ACTIVE",planName:name,renewalDate:new Date(end),monthlyCostCents:next.amount}});
 const bot=await tx.botInstance.create({data:{serviceId:service.id,name,status:"STOPPED",...(premium?{botClientId:"1574356743125729351"}:{})}});
 await tx.botConfiguration.create({data:{botInstanceId:bot.id,prefix:"!",embedColorHex:"#3B82F6",modulesEnabled:["moderation","tickets","utility"]}});
 const sub=await tx.subscription.create({data:{userId:next.userId,serviceId:service.id,planName:name,amountCents:next.amount,currency:"EUR",interval:annual?"YEAR":"MONTH",status:"ACTIVE",currentPeriodStart:new Date(start),currentPeriodEnd:new Date(end)}});
 next.localSubscriptionId=sub.id;next.serviceId=service.id;
 if(premium)await tx.setting.create({data:{key:"axyon:premium:seat:"+sub.id,category:"BOT_PREMIUM_SEAT",isPublic:false,value:JSON.stringify({userId:next.userId,botId:bot.id,subscriptionId:sub.id,serviceId:service.id})}});
 await tx.setting.create({data:{key:"creem:local:"+sub.id,category:"PAYMENTS",isPublic:false,value:remoteId}});
 await tx.order.update({where:{id:order.id},data:{status:"COMPLETED"}});
 await queueMail(tx,{userId:next.userId,kind:"service",reference:order.id});
 }else if(!next.review&&eventAt>=Number(next.lastEventAt||0)&&end>=Number(next.periodEnd||0)){
 const updated=await tx.subscription.updateMany({where:{id:next.localSubscriptionId,userId:next.userId,serviceId:next.serviceId,stripeSubscriptionId:null},data:{status:"ACTIVE",currentPeriodStart:new Date(start),currentPeriodEnd:new Date(end),cancelAtPeriodEnd:false}});
 if(updated.count!==1)throw Error("LOCAL_SUBSCRIPTION_MISMATCH");
 await tx.service.updateMany({where:{id:next.serviceId,userId:next.userId,status:"ACTIVE"},data:{renewalDate:new Date(end)}});
 }
 if(!next.review&&eventAt>=Number(next.lastEventAt||0)&&end>=Number(next.periodEnd||0)){next.lastEventAt=eventAt;next.periodEnd=end;next.state="PAID";}
 await queueMail(tx,{userId:next.userId,kind:"paid",reference:payment.id});
 await queueMail(tx,{userId:next.userId,kind:"invoice",reference:payment.id});
 // Creem is the seller of record: keep payment evidence, not an Axyon tax invoice.
 await tx.setting.create({data:{key:receiptKey,category:"CREEM_RECEIPT",isPublic:false,value:JSON.stringify({remoteId,userId:next.userId,subscriptionId:next.localSubscriptionId,transactionId:payment.id,amount:payment.amount_paid,tax:payment.tax_amount??null,currency:"EUR",periodEnd:end,paidAt:payment.created_at})}});
 }
 }else if(financial||eventAt>=Number(next.lastEventAt||0)){
 if(financial){next.review=true;next.state="REVIEW";if(next.localSubscriptionId)await tx.subscription.updateMany({where:{id:next.localSubscriptionId,userId:next.userId},data:{status:"PAST_DUE"}});}
 else if(kind==="subscription.canceled"||kind==="subscription.scheduled_cancel"){next.state="CANCELED";if(next.localSubscriptionId)await tx.subscription.updateMany({where:{id:next.localSubscriptionId,userId:next.userId},data:{cancelAtPeriodEnd:true}});}
 else if(kind==="subscription.expired"||kind==="subscription.paused"||kind==="subscription.unpaid"||kind==="subscription.past_due"){next.state=kind;if(next.localSubscriptionId)await tx.subscription.updateMany({where:{id:next.localSubscriptionId,userId:next.userId,...(kind==="subscription.paused"?{}:{currentPeriodEnd:{lte:new Date()}})},data:{status:"PAST_DUE"}});}
 else if(kind==="subscription.update"&&o.status==="active"&&!next.review&&next.localSubscriptionId){await tx.subscription.updateMany({where:{id:next.localSubscriptionId,userId:next.userId,status:"ACTIVE",currentPeriodEnd:{gt:new Date()}},data:{cancelAtPeriodEnd:false}});}
 if(financial||["subscription.canceled","subscription.scheduled_cancel","subscription.expired","subscription.paused","subscription.unpaid","subscription.past_due","subscription.update"].includes(kind))next.lastEventAt=Math.max(eventAt,Number(next.lastEventAt||0));
 }
 if(next.localSubscriptionId&&next.plan==="price-axyon-premium-monthly"){
 const seat=await tx.setting.findUnique({where:{key:"axyon:premium:seat:"+next.localSubscriptionId}});
 if(seat&&!seat.isPublic&&seat.category==="BOT_PREMIUM_SEAT"){
 const s=JSON.parse(seat.value);if(s.guildId){
 const grantKey="axyon:shared:grant:"+s.guildId;const grant=await tx.setting.findUnique({where:{key:grantKey}});
 if(!grant||grant.isPublic||grant.category!=="BOT_SHARED_GRANT")throw Error("GRANT_MISSING");
 const g=JSON.parse(grant.value);if(g.botId!==s.botId||g.userId!==next.userId||g.plan!=="PREMIUM")throw Error("GRANT_MISMATCH");
 const local=await tx.subscription.findUnique({where:{id:next.localSubscriptionId}});
 const active=local?.status==="ACTIVE"&&local.currentPeriodEnd>new Date();
 if(!active&&s.previousBetaBotId&&local&&local.currentPeriodEnd<=new Date()){
 const betaSeat=await tx.setting.findUnique({where:{key:"axyon:beta:test:"+next.userId}});
 const b=betaSeat&&betaSeat.category==="BOT_BETA_TEST"&&!betaSeat.isPublic?JSON.parse(betaSeat.value):null;
 const beta=await tx.botInstance.findUnique({where:{id:s.previousBetaBotId},include:{service:true,configuration:true}});
 const premium=await tx.botInstance.findUnique({where:{id:s.botId},include:{service:true}});
 const occupants=await tx.botInstance.findMany({where:{OR:[{guildId:s.guildId},{allowedGuildIds:{has:s.guildId}}]},select:{id:true}});
 const owner=await tx.user.findFirst({where:{id:next.userId,isActive:true},select:{discordId:true}});
 const guild=await tx.guild.findUnique({where:{id:s.guildId},select:{ownerId:true}});
 if(b&&b.userId===next.userId&&b.plan==="BETA"&&b.test===true&&b.lifetime===true&&b.botId===beta?.id&&b.guildId===s.guildId&&b.premiumBotId===s.botId&&beta&&beta.guildId===null&&!beta.allowedGuildIds.length&&beta.botClientId===g.applicationId&&!beta.configuration?.tokenSecretRef&&beta.service.userId===next.userId&&beta.service.status==="ACTIVE"&&premium&&premium.guildId===s.guildId&&premium.service.userId===next.userId&&occupants.length===1&&occupants[0].id===s.botId&&owner?.discordId&&owner.discordId===guild?.ownerId){
 await tx.botInstance.update({where:{id:premium.id},data:{guildId:null,status:"STOPPED"}});
 await tx.botInstance.update({where:{id:beta.id},data:{guildId:s.guildId,status:"STOPPED"}});
 await tx.setting.update({where:{key:grantKey},data:{value:JSON.stringify({botId:beta.id,userId:next.userId,guildId:s.guildId,applicationId:g.applicationId,plan:"BETA",status:"ACTIVE",expiresAt:null,test:true})}});
 await tx.setting.update({where:{key:betaSeat!.key},data:{value:JSON.stringify({...b,status:"ACTIVE",premiumBotId:null})}});
 await tx.setting.update({where:{key:seat.key},data:{value:JSON.stringify({...s,guildId:null,previousBetaBotId:null})}});
 await tx.auditLog.create({data:{userId:next.userId,action:"PREMIUM_EXPIRED_BETA_RESTORED",entityType:"BOT",entityId:beta.id,detailsJson:{guildId:s.guildId,previousBotId:premium.id,subscriptionId:local.id}}});
 }else await tx.setting.update({where:{key:grantKey},data:{value:JSON.stringify({...g,status:"SUSPENDED",expiresAt:local.currentPeriodEnd.getTime()})}});
 }else await tx.setting.update({where:{key:grantKey},data:{value:JSON.stringify({...g,status:active?"ACTIVE":"SUSPENDED",expiresAt:local?.currentPeriodEnd.getTime()||g.expiresAt})}});
 }}}
 await tx.setting.upsert({where:{key},create:{key,category:"CREEM_LIVE_SUBSCRIPTION",isPublic:false,value:JSON.stringify(next)},update:{value:JSON.stringify(next)}});
 await tx.setting.create({data:{key:eventKey,category:"CREEM_LIVE_EVENT",isPublic:false,value:JSON.stringify({kind,remoteId,at:eventAt})}});
 });
 await flushMail(5).catch(()=>{});
}
