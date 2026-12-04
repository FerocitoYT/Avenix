import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {verifyCreemSignature,creemMode} from "@/lib/creem";
import {createHash} from "node:crypto";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export async function POST(req:Request){
 const raw=await req.text();
 if(raw.length>262144||!verifyCreemSignature(raw,req.headers.get("creem-signature")))return NextResponse.json({error:"INVALID_SIGNATURE"},{status:401});
 try{
 const e=JSON.parse(raw);
 if(typeof e.id!=="string"||!/^evt_[A-Za-z0-9]+$/.test(e.id)||typeof e.eventType!=="string"||!e.object)return NextResponse.json({error:"INVALID_EVENT"},{status:400});
 // Test events are recorded only, never provision real services or tax invoices.
 if(creemMode()!=="test"||e.object.mode!=="test")return NextResponse.json({error:"MODE_NOT_SUPPORTED"},{status:409});
 const key="creem:test:event:"+createHash("sha256").update(e.id).digest("hex");
 const object=e.object;
 let matched=false;
 if(e.eventType==="checkout.completed"){
 const orderId=object.request_id;
 if(typeof orderId==="string"){
 const record=await prisma.setting.findUnique({where:{key:"creem:test:order:"+orderId}});
 if(record&&!record.isPublic&&record.category==="PAYMENTS"){
 const expected=JSON.parse(record.value);
 matched=object.id===expected.checkoutId&&object.metadata?.orderId===orderId&&object.metadata?.userId===expected.userId&&object.order?.status==="paid"&&object.order?.product===expected.productId&&object.order?.currency==="EUR";
 }
 }
 }
 await prisma.setting.upsert({where:{key},create:{key,category:"CREEM_TEST_EVENT",isPublic:false,value:JSON.stringify({eventType:e.eventType,objectId:typeof object.id==="string"?object.id:null,matched,at:Date.now()})},update:{}});
 return NextResponse.json({received:true,test:true,matched});
 }catch{console.error("[Creem] Test webhook processing failed");return NextResponse.json({error:"PROCESSING_FAILED"},{status:503});}
}
export async function GET(){return NextResponse.json({status:"online",mode:"test",liveFulfillment:false},{headers:{"Cache-Control":"no-store"}});}
