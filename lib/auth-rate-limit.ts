import {prisma} from "@/lib/prisma";
import {createHmac} from "node:crypto";
export async function authLimit(scope:string,identity:string,limit:number,seconds:number){
 const secret=process.env.JWT_SECRET||process.env.AUTH_SECRET;
 if(!secret||secret.length<32)throw Error("AUTH_SECRET");
 const window=Math.floor(Date.now()/(seconds*1000));
 const digest=createHmac("sha256",secret).update(scope+":"+identity).digest("hex");
 const key="security:limit:"+scope+":"+window+":"+digest;
 return prisma.$transaction(async tx=>{
 await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))::text AS locked`;
 const row=await tx.setting.findUnique({where:{key}});
 const count=row?Number(row.value):0;
 if(!Number.isSafeInteger(count)||count<0||count>=limit)return false;
 await tx.setting.upsert({where:{key},create:{key,category:"AUTH_RATE_LIMIT",isPublic:false,value:String(count+1)},update:{value:String(count+1)}});
 return true;
 });
}
export function clientIp(req:Request){return (req.headers.get("x-vercel-forwarded-for")||"unknown").split(",")[0].trim().slice(0,100);}
