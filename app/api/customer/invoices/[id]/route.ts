import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {invoicePdf} from "@/lib/invoice-pdf";
import {readInvoiceIssuer} from "@/lib/invoice-issuer";

import {z} from "zod";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const party=z.object({name:z.string().trim().min(1).max(100),taxId:z.string().trim().min(1).max(40),address:z.string().trim().min(1).max(140)});
const snapshotSchema=z.object({issuer:party,customer:z.object({name:z.string().max(100),taxId:z.string().max(40),address:z.string().max(140)}),concept:z.string().max(140),method:z.string().max(30)});
const formatDate=(d:Date)=>d.toLocaleDateString("es-ES",{timeZone:"Europe/Madrid"});
const escapeHtml=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]||c));
function invoiceError(req:Request,message:string,status:number){
 const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Vary":"Accept"};
 if(!req.headers.get("accept")?.includes("text/html"))return Response.json({error:message},{status,headers});
 return new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Factura no disponible · Axyon</title><style>body{margin:0;background:#0b1220;color:#e2e8f0;font:16px system-ui,sans-serif;min-height:100vh;display:grid;place-items:center}main{box-sizing:border-box;width:min(92%,480px);padding:32px;border:1px solid #334155;border-radius:20px;background:#111827}small{color:#93c5fd;font-weight:700;letter-spacing:2px}h1{font-size:26px;margin:20px 0 12px}p{color:#cbd5e1;line-height:1.6}a{display:inline-block;margin:12px 12px 0 0;padding:12px 16px;border-radius:10px;background:#2563eb;color:#fff;text-decoration:none;font-weight:600}a.secondary{background:#263449}</style></head><body><main><small>AXYON · FACTURACIÓN</small><h1>${status===401?"Inicia sesión":"Factura no disponible"}</h1><p>${escapeHtml(message)}</p><a href="${status===401?"/auth/login":"/dashboard/facturacion"}">${status===401?"Iniciar sesión":"Volver a facturación"}</a><a class="secondary" href="/dashboard/soporte">Contactar con soporte</a></main></body></html>`,{status,headers:{...headers,"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}});
}
export async function GET(_req:Request,{params}:{params:{id:string}}){
 const u=await getCurrentUser();if(!u)return invoiceError(_req,"No autorizado",401);
 try{
 const actor=await prisma.user.findFirst({where:{id:u.id,isActive:true},select:{id:true,role:true}});if(!actor)return invoiceError(_req,"No autorizado",401);
 const invoice=await prisma.invoice.findFirst({where:{id:params.id,...(actor.role==="ADMIN"?{}:{userId:actor.id})},include:{user:{select:{name:true,companyName:true,taxId:true,address:true,city:true,postalCode:true,country:true}},subscription:{select:{planName:true}},order:{select:{services:{select:{planName:true},take:1}}}}});
 if(!invoice)return invoiceError(_req,"Factura no encontrada",404);
 if(!["ISSUED","PAID","UNCOLLECTIBLE"].includes(invoice.status))return invoiceError(_req,"Esta factura no está disponible para descarga.",409);
 if(invoice.amountCents+invoice.vatAmountCents!==invoice.totalAmountCents)return invoiceError(_req,"Factura pendiente de revisión de importes.",409);
 const key="invoice:document:"+invoice.id;
 let stored=await prisma.setting.findUnique({where:{key}});
 if(!stored){
  const issuer=await readInvoiceIssuer();
  if(!issuer.success)return invoiceError(_req,"Datos fiscales del emisor pendientes de configuración. Contacta con soporte.",409);
  const customer={name:(invoice.user.companyName||invoice.user.name).slice(0,100),taxId:(invoice.user.taxId||"").slice(0,40),address:[invoice.user.address,invoice.user.postalCode,invoice.user.city,invoice.user.country].filter(Boolean).join(", ").slice(0,140)};
  const concept=(invoice.subscription?.planName||invoice.order?.services[0]?.planName||"Servicios Axyon").slice(0,140);
  const method=invoice.stripePaymentIntentId?.startsWith("PAYPAL-")?"PayPal":invoice.stripeInvoiceId||invoice.stripePaymentIntentId?"Stripe":"No especificado";
  stored=await prisma.setting.upsert({where:{key},create:{key,value:JSON.stringify({issuer:issuer.data,customer,concept,method}),category:"INVOICE_PRIVATE",isPublic:false},update:{}});
 }
 const snap=snapshotSchema.parse(JSON.parse(stored.value));
 const pdf=invoicePdf({number:invoice.invoiceNumber,date:formatDate(invoice.createdAt),paidDate:invoice.status==="PAID"&&invoice.paidAt?formatDate(invoice.paidAt):"No consta",status:invoice.status==="PAID"?"PAGADA":invoice.status==="UNCOLLECTIBLE"?"IMPAGADA":"EMITIDA - PENDIENTE DE PAGO",issuer:[snap.issuer.name,"NIF: "+snap.issuer.taxId,snap.issuer.address],customer:[snap.customer.name,...(snap.customer.taxId?["NIF: "+snap.customer.taxId]:[]),snap.customer.address],concept:snap.concept,currency:invoice.currency,base:invoice.amountCents,tax:invoice.vatAmountCents,total:invoice.totalAmountCents,method:snap.method});
 return new Response(new Uint8Array(pdf),{headers:{"Content-Type":"application/pdf","Content-Length":String(pdf.byteLength),"Content-Disposition":'attachment; filename="'+invoice.invoiceNumber.replace(/[^A-Za-z0-9_-]/g,"_")+'.pdf"',"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 }catch(e){console.error("[Invoice PDF]",e instanceof Error?e.name:"Error");return invoiceError(_req,"No se pudo generar la factura",500);}
}
