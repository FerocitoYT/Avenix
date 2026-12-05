import {prisma} from "@/lib/prisma";
import {randomUUID} from "node:crypto";
import type {Prisma} from "@prisma/client";
export const sessionVersionKey=(id:string)=>"security:session-version:"+id;
export async function sessionVersion(id:string){const s=await prisma.setting.findUnique({where:{key:sessionVersionKey(id)}});return s?.value||"0";}
export async function revokeSessions(tx:Prisma.TransactionClient,id:string){const value=randomUUID();await tx.setting.upsert({where:{key:sessionVersionKey(id)},create:{key:sessionVersionKey(id),category:"SESSION_VERSION",isPublic:false,value},update:{value}});}
