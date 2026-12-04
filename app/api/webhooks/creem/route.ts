import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {verifyCreemSignature,creemMode,creemLiveReady} from "@/lib/creem";
import {processCreemTestEvent} from "@/lib/creem-test-events";
import {processCreemLiveEvent} from "@/lib/creem-live";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export async function POST(req:Request){
 const raw=await req.text();
 if(raw.length>262144||!verifyCreemSignature(raw,req.headers.get("creem-signature")))return NextResponse.json({error:"INVALID_SIGNATURE"},{status:401});
 try{
 const e=JSON.parse(raw);
 if(typeof e.id!=="string"||!/^evt_[A-Za-z0-9_]+$/.test(e.id)||typeof e.eventType!=="string"||!e.object)return NextResponse.json({error:"INVALID_EVENT"},{status:400});
 // Test events are recorded only, never provision real services or tax invoices.
 if(creemMode()==="live"){if(!process.env.CREEM_API_KEY||["test","sandbox"].includes(e.object.mode))return NextResponse.json({error:"LIVE_DISABLED"},{status:409});await processCreemLiveEvent(e);return NextResponse.json({received:true});}
 if(["prod","live"].includes(e.object.mode))return NextResponse.json({error:"MODE_NOT_SUPPORTED"},{status:409});
 const result=await processCreemTestEvent(e);
 return NextResponse.json({received:true,test:true,matched:result.matched});
 }catch{console.error("[Creem] Webhook processing failed");return NextResponse.json({error:"PROCESSING_FAILED"},{status:503});}
}
export async function GET(){return NextResponse.json({status:"online",mode:creemMode(),liveFulfillment:creemLiveReady()},{headers:{"Cache-Control":"no-store"}});}
