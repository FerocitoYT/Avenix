import {prisma} from "@/lib/prisma";
import {createHash,randomBytes} from "node:crypto";
import {queueMail,mailReady} from "@/lib/transactional-mail";
import type {Prisma} from "@prisma/client";
const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
export async function createVerification(db:Prisma.TransactionClient,userId:string,locale:"es"|"en"){
 const code=randomBytes(24).toString("base64url"),now=Date.now();
 await db.setting.upsert({where:{key:"email:verify:"+userId},create:{key:"email:verify:"+userId,category:"EMAIL_VERIFY",isPublic:false,value:JSON.stringify({digest:digest(code),expires:now+1800000,issued:now,attempts:0})},update:{value:JSON.stringify({digest:digest(code),expires:now+1800000,issued:now,attempts:0})}});
 await db.setting.upsert({where:{key:"email:locale:"+userId},create:{key:"email:locale:"+userId,category:"EMAIL_LOCALE",isPublic:false,value:locale},update:{value:locale}});
 await queueMail(db,{userId,kind:"verify",reference:digest(code),code,locale});
}
export async function emailVerificationRequired(userId:string){const s=await prisma.setting.findUnique({where:{key:"email:verify:"+userId}});return !!s&&s.category==="EMAIL_VERIFY"&&!s.isPublic;}
export {digest,mailReady};
