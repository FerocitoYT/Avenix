import {prisma} from "@/lib/prisma";
import {createHash} from "node:crypto";
import type {Prisma} from "@prisma/client";
type DB=Prisma.TransactionClient;
export type MailKind="verify"|"pending"|"paid"|"invoice"|"service"|"renewal";
type Message={userId:string;kind:MailKind;reference:string;url?:string;code?:string;locale?:"es"|"en"};
const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
export const mailReady=()=>!!process.env.RESEND_API_KEY&&process.env.AXYON_TRANSACTIONAL_EMAIL_ENABLED==="true";
export async function queueMail(db:DB,m:Message){
 if(!mailReady())return;
 const key="mail:outbox:"+digest(m.kind+":"+m.userId+":"+m.reference);
 await db.setting.upsert({where:{key},create:{key,category:"MAIL_OUTBOX",isPublic:false,value:JSON.stringify({...m,created:Date.now(),attempts:0})},update:{}});
}
export async function flushMail(limit=10){
 if(!mailReady())return {sent:0,failed:0};
 const rows=await prisma.setting.findMany({where:{category:"MAIL_OUTBOX",isPublic:false},orderBy:{updatedAt:"asc"},take:Math.min(limit,20)});
 let sent=0,failed=0;
 for(const row of rows){
 try{
 const m=JSON.parse(row.value) as Message&{created:number;attempts:number;nextAt?:number};
 if(m.nextAt&&m.nextAt>Date.now())continue;
 const user=await prisma.user.findFirst({where:{id:m.userId,isActive:true},select:{email:true}});
 if(!user||Date.now()-m.created>7*86400000||m.attempts>=10){await prisma.setting.updateMany({where:{id:row.id,value:row.value},data:{category:"MAIL_DEAD",value:JSON.stringify({kind:m.kind,reference:m.reference,reason:"expired_or_unavailable"})}});continue;}
 if(m.kind==="verify"){const state=await prisma.setting.findUnique({where:{key:"email:verify:"+m.userId}});if(!state||JSON.parse(state.value).digest!==digest(m.code||"")||JSON.parse(state.value).expires<Date.now()){await prisma.setting.deleteMany({where:{id:row.id,value:row.value}});continue;}}
 if(m.kind==="pending"){const order=await prisma.order.findFirst({where:{id:m.reference,userId:m.userId,status:"PENDING"},select:{id:true}});if(!order){await prisma.setting.deleteMany({where:{id:row.id,value:row.value}});continue;}}
 const locale=await prisma.setting.findUnique({where:{key:"email:locale:"+m.userId}});
 const en=(m.locale||locale?.value)==="en";
 const copy:Record<MailKind,[string,string,string,string]>={verify:["Verifica tu correo","Confirma tu dirección de correo para continuar. El código caduca en 30 minutos.","Verify your email","Confirm your email address to continue. The code expires in 30 minutes."],pending:["Pago pendiente","Tu pedido está pendiente de confirmación. Si ya pagaste, no vuelvas a pagar. Consulta el estado en Axyon Control.","Payment pending","Your order is awaiting confirmation. If you already paid, do not pay again. Check Axyon Control."],paid:["Pago confirmado","Hemos confirmado tu pago. Consulta los detalles en Axyon Control.","Payment confirmed","Your payment has been confirmed. View details in Axyon Control."],invoice:["Documentación de facturación","Consulta tu factura o recibo oficial en el portal de facturación correspondiente.","Billing document","View your official invoice or receipt in the appropriate billing portal."],service:["Servicio disponible","Tu licencia está disponible. Accede a Axyon Control para configurar o vincular tu servidor.","Service available","Your license is available. Open Axyon Control to configure or link your server."],renewal:["Renovación confirmada","Hemos confirmado la renovación de tu suscripción.","Renewal confirmed","Your subscription renewal has been confirmed."]};
 const c=copy[m.kind];if(!c)throw Error("kind");
 const link=m.kind==="verify"?"https://www.axyon.es/auth/verify-email":m.kind==="service"?"https://www.axyon.es/dashboard/bots":"https://www.axyon.es/dashboard/facturacion";
 const code=m.kind==="verify"&&m.code?"\n\n"+m.code:"";
 const subject="Axyon | "+c[en?2:0];
 const body=c[en?3:1]+code+"\n\n"+link+"\n\n"+(en?"Automatic message. Do not reply.":"Mensaje automático. No respondas a este correo.");
 const res=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":row.key.slice(12)},body:JSON.stringify({from:"Axyon <noreply@axyon.es>",to:[user.email],subject,text:body}),signal:AbortSignal.timeout(6000),cache:"no-store"});
 if(!res.ok)throw Error("SEND_FAILED");
 await prisma.setting.updateMany({where:{id:row.id,value:row.value},data:{category:"MAIL_SENT",value:JSON.stringify({kind:m.kind,reference:m.reference,sentAt:Date.now()})}});sent++;
 }catch{failed++;try{const m=JSON.parse(row.value);await prisma.setting.updateMany({where:{id:row.id,value:row.value},data:{value:JSON.stringify({...m,attempts:(m.attempts||0)+1,nextAt:Date.now()+Math.min(3600000,60000*2**Math.min(m.attempts||0,6))})}});}catch{}}
 }
 return {sent,failed};
}
export async function notifyMail(m:Message){try{await queueMail(prisma,m);await flushMail(5);}catch{console.error("[Mail] queue failed");}}
