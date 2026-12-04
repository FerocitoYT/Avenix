import {createHmac,timingSafeEqual} from "node:crypto";
export const creemMode=()=>process.env.CREEM_MODE==="live"?"live":"test";
export function creemProduct(plan:string){
 return plan==="price-bot-monthly"?process.env.CREEM_PRODUCT_MONTHLY:plan==="price-bot-annual"?process.env.CREEM_PRODUCT_ANNUAL:plan==="price-axyon-premium-monthly"?process.env.CREEM_PRODUCT_PREMIUM:undefined;
}
export function creemReady(){
 return process.env.CREEM_ENABLED==="true"&&creemMode()==="test"&&!!process.env.CREEM_API_KEY&&!!process.env.CREEM_WEBHOOK_SECRET;
}
// Initial rollout intentionally test-only. Live fulfillment is a separate release gate.
export async function createCreemCheckout(input:{productId:string;orderId:string;orderNumber:string;userId:string;email:string}){
 if(!creemReady()||!/^prod_[A-Za-z0-9]+$/.test(input.productId))throw Error("CREEM_NOT_READY");
 const res=await fetch("https://test-api.creem.io/v1/checkouts",{method:"POST",headers:{"x-api-key":process.env.CREEM_API_KEY!,"Content-Type":"application/json"},body:JSON.stringify({product_id:input.productId,request_id:input.orderId,units:1,customer:{email:input.email},success_url:"https://www.axyon.es/admin/creem?returned="+encodeURIComponent(input.orderNumber),metadata:{orderId:input.orderId,userId:input.userId}}),signal:AbortSignal.timeout(12000),cache:"no-store"});
 if(!res.ok)throw Error("CREEM_CHECKOUT_FAILED");
 const data=await res.json();const url=new URL(data.checkout_url);
 if(url.protocol!=="https:"||!["checkout.creem.io","test-checkout.creem.io"].includes(url.hostname)||url.username||url.password||data.mode!=="test"||typeof data.id!=="string")throw Error("CREEM_RESPONSE_INVALID");
 return {id:data.id,url:url.href};
}
export function verifyCreemSignature(raw:string,signature:string|null){
 const secret=process.env.CREEM_WEBHOOK_SECRET;
 if(!secret||!signature||! /^[a-fA-F0-9]{64}$/.test(signature))return false;
 return timingSafeEqual(createHmac("sha256",secret).update(raw).digest(),Buffer.from(signature,"hex"));
}

export async function creemTestRequest(path:string,body?:Record<string,unknown>){
 if(!creemReady())throw Error("CREEM_NOT_READY");
 const r=await fetch("https://test-api.creem.io/v1/"+path,{method:body?"POST":"GET",headers:{"x-api-key":process.env.CREEM_API_KEY!,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(12000),cache:"no-store"});
 if(!r.ok)throw Error("CREEM_API_FAILED");
 return r.json();
}
export async function creemTestPortal(customerId:string){
 if(!/^cust_[A-Za-z0-9]+$/.test(customerId))throw Error("INVALID_CUSTOMER");
 const d=await creemTestRequest("customers/billing",{customer_id:customerId});
 const url=new URL(d.customer_portal_link);
 if(url.protocol!=="https:"||!["creem.io","www.creem.io","portal.creem.io","test-portal.creem.io","checkout.creem.io"].includes(url.hostname)||url.username||url.password)throw Error("INVALID_PORTAL");
 return url.href;
}

export function creemLiveReady(){
 return process.env.CREEM_ENABLED==="true"&&creemMode()==="live"&&process.env.CREEM_LIVE_APPROVED==="true"&&!!process.env.CREEM_API_KEY&&!!process.env.CREEM_WEBHOOK_SECRET;
}
export async function creemLiveRequest(path:string,body?:Record<string,unknown>){
 if(creemMode()!=="live"||!process.env.CREEM_API_KEY)throw Error("CREEM_LIVE_DISABLED");
 const r=await fetch("https://api.creem.io/v1/"+path,{method:body?"POST":"GET",headers:{"x-api-key":process.env.CREEM_API_KEY!,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(12000),cache:"no-store"});
 if(!r.ok)throw Error("CREEM_API_FAILED");
 return r.json();
}
export function trustedCreemUrl(value:string){
 const u=new URL(value);if(u.protocol!=="https:"||!(u.hostname==="pay.axyon.es"||u.hostname==="creem.io"||u.hostname.endsWith(".creem.io"))||u.username||u.password)throw Error("CREEM_URL");return u.href;
}

export async function inspectCreemProduct(plan:string){
 const productId=creemProduct(plan);
 const amount=plan==="price-bot-monthly"?900:plan==="price-bot-annual"?7000:plan==="price-axyon-premium-monthly"?200:0;
 if(!productId||!/^prod_[A-Za-z0-9]+$/.test(productId)||!amount)return {ok:false,reason:"PRODUCT_NOT_CONFIGURED"};
 try{const p=await creemLiveRequest("products?product_id="+encodeURIComponent(productId));
 const checks=[
 {field:"id",ok:p.id===productId,expected:"configured product",actual:p.id===productId?"match":"different"},
 {field:"mode",ok:["prod","live"].includes(p.mode),expected:"prod",actual:p.mode},
 {field:"price",ok:p.price===amount,expected:amount,actual:p.price},
 {field:"currency",ok:p.currency==="EUR",expected:"EUR",actual:p.currency},
 {field:"tax_mode",ok:p.tax_mode==="inclusive",expected:"inclusive",actual:p.tax_mode},
 {field:"billing_type",ok:p.billing_type==="recurring",expected:"recurring",actual:p.billing_type},
 {field:"billing_period",ok:p.billing_period===(plan==="price-bot-annual"?"every-year":"every-month"),expected:plan==="price-bot-annual"?"every-year":"every-month",actual:p.billing_period},
 {field:"status",ok:p.status==="active",expected:"active",actual:p.status}
 ];
 const mismatches=checks.filter(c=>!c.ok).map(({field,expected,actual})=>({field,expected,actual:typeof actual==="string"?actual.slice(0,100):typeof actual==="number"?actual:null}));
 const ok=mismatches.length===0;
 return {ok,reason:ok?"OK":"PRODUCT_MISMATCH",price:p.price,currency:p.currency,taxMode:p.tax_mode,period:p.billing_period,status:p.status,mismatches};
 }catch{return {ok:false,reason:"API_FAILED"};}
}
export const premiumCreemReady=()=>creemLiveReady()&&process.env.AXYON_SHARED_PREMIUM_ENABLED==="true"&&!!process.env.AXYON_OFFICIAL_BOT_TOKEN&&!!creemProduct("price-axyon-premium-monthly");
