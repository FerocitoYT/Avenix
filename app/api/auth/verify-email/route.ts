import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {createVerification,digest,mailReady} from "@/lib/email-verification";
import {flushMail} from "@/lib/transactional-mail";
export const dynamic="force-dynamic";
export async function POST(req:Request){
 if(!["https://www.axyon.es","https://axyon.es"].includes(req.headers.get("origin")||""))return NextResponse.json({error:"ORIGIN"},{status:403});
 const u=await getCurrentUser(true);if(!u)return NextResponse.json({error:"AUTH"},{status:401});
 const p=await req.json().catch(()=>null);
 const result=await prisma.$transaction(async tx=>{
 await tx.$queryRaw`SELECT pg_advisory_xact_lock(8242096)::text AS locked`;
 const row=await tx.setting.findUnique({where:{key:"email:verify:"+u.id}});
 if(!row||row.category!=="EMAIL_VERIFY"||row.isPublic)return "verified";
 const v=JSON.parse(row.value);
 if(p?.action==="resend"){
 if(!mailReady())return "unavailable";
 if(Date.now()-v.issued<120000)return "wait";
 await createVerification(tx,u.id,p.locale==="en"?"en":"es");return "sent";
 }
 if(v.expires<Date.now()||v.attempts>=10)return "expired";
 if(typeof p?.code!=="string"||! /^[A-Za-z0-9_-]{32}$/.test(p.code)||digest(p.code)!==v.digest){await tx.setting.update({where:{id:row.id},data:{value:JSON.stringify({...v,attempts:v.attempts+1})}});return "invalid";}
 await tx.setting.update({where:{id:row.id},data:{category:"EMAIL_VERIFIED",value:JSON.stringify({verifiedAt:Date.now()})}});return "verified";
 });
 if(result==="sent")await flushMail(10).catch(()=>{});
 return NextResponse.json({status:result},{status:["sent","verified"].includes(result)?200:400});
}
