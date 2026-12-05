import {prisma} from "@/lib/prisma";
export async function creemBillingHistory(userId?:string){
 const rows=await prisma.setting.findMany({where:{category:"CREEM_RECEIPT",isPublic:false,key:{startsWith:"creem:live:transaction:"}},select:{value:true,updatedAt:true}});
 const records=rows.flatMap(row=>{try{
 const v=JSON.parse(row.value);if(typeof v.userId!=="string"||(userId&&v.userId!==userId)||typeof v.subscriptionId!=="string"||!/^tran_[A-Za-z0-9_]+$/.test(v.transactionId)||v.currency!=="EUR"||!Number.isSafeInteger(v.amount)||v.amount<=0)return [];
 const date=new Date(v.paidAt);const tax=Number.isSafeInteger(v.tax)&&v.tax>=0&&v.tax<=v.amount?v.tax:null;
 return [{userId:v.userId,subscriptionId:v.subscriptionId,transactionId:v.transactionId,amount:v.amount,tax,createdAt:Number.isFinite(date.getTime())?date.toISOString():row.updatedAt.toISOString()}];
 }catch{return [];}});
 const ids=Array.from(new Set<string>(records.map(r=>r.subscriptionId)));
 const subs=await prisma.subscription.findMany({where:{id:{in:ids},...(userId?{userId}:{})},select:{id:true,userId:true,planName:true,user:{select:{name:true,taxId:true}}}});
 const map=new Map(subs.map(s=>[s.id,s]));
 return records.flatMap(r=>{const s=map.get(r.subscriptionId);if(!s||s.userId!==r.userId)return [];
 return [{id:"creem:"+r.transactionId,invoiceNumber:r.transactionId,documentType:"CREEM_PAYMENT_REFERENCE",paymentProvider:"CREEM" as const,subscriptionId:s.id,clientName:s.user.name,clientTaxId:s.user.taxId||undefined,concept:s.planName,description:s.planName,baseAmountCents:r.tax===null?null:r.amount-r.tax,vatAmountCents:r.tax,totalAmountCents:r.amount,status:"PAID",statusLabel:"Pagada",stripeVerified:true,createdAt:r.createdAt}];
 });
}
