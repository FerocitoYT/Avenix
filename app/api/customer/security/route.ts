import {NextResponse} from "next/server";
import {getCurrentUser,verifyPassword} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {authLimit} from "@/lib/auth-rate-limit";
import {revokeSessions} from "@/lib/session-state";
import {totpKey,newTotpSecret,totpEnabled,totpStep,newRecoveryCodes,recoveryDigest,encryptSecret,decryptSecret} from "@/lib/totp";
import {z} from "zod";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(){const u=await getCurrentUser(false,true);if(!u)return reply({error:"AUTH"},401);const [enabled,history]=await Promise.all([totpEnabled(u.id),prisma.auditLog.findMany({where:{userId:u.id,action:{in:["USER_LOGIN_SUCCESS","USER_LOGIN_DISCORD","TOTP_ENABLED","TOTP_DISABLED","SESSIONS_REVOKED","RECOVERY_CODES_ROTATED"]}},select:{action:true,createdAt:true},orderBy:{createdAt:"desc"},take:30})]);return reply({enabled,history,adminRequired:process.env.AXYON_ADMIN_TOTP_REQUIRED==="true"&&u.role!=="CLIENT"});}
export async function POST(req:Request){try{
 const u=await getCurrentUser(false,true);if(!u)return reply({error:"AUTH"},401);
 if(!await authLimit("security-change",u.id,10,900))return reply({error:"RATE_LIMIT"},429);
 const p=z.object({action:z.enum(["setup","enable","disable","revoke","recovery"]),password:z.string().min(1).max(1024),code:z.string().max(6).optional()}).strict().safeParse(await req.json());if(!p.success)return reply({error:"INVALID"},400);
 const user=await prisma.user.findUnique({where:{id:u.id},select:{passwordHash:true}});if(!user?.passwordHash||!await verifyPassword(p.data.password,user.passwordHash))return reply({error:"PASSWORD"},403);
 const d=p.data,key=totpKey(u.id),pending=key+":pending";
 const result=await prisma.$transaction(async tx=>{
 await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))::text AS locked`;
 const row=await tx.setting.findUnique({where:{key}}),active=row?.category==="TOTP_ACTIVE"&&!row.isPublic;
 if(active&&d.action!=="enable"){const v=JSON.parse(row!.value),step=totpStep(decryptSecret(v.secret),d.code||"");if(step===null||step<=v.lastStep)return {error:"CODE"};await tx.setting.update({where:{key},data:{value:JSON.stringify({...v,lastStep:step})}});}
 if(d.action==="setup"){if(active)return {error:"ALREADY_ACTIVE"};const secret=newTotpSecret(),value=JSON.stringify({secret:encryptSecret(secret),expires:Date.now()+600000});await tx.setting.upsert({where:{key:pending},create:{key:pending,category:"TOTP_PENDING",isPublic:false,value},update:{value}});return {secret,uri:"otpauth://totp/Axyon:"+encodeURIComponent(u.email)+"?secret="+secret+"&issuer=Axyon&algorithm=SHA1&digits=6&period=30"};}
 let recoveryCodes:string[]|undefined;
 if(d.action==="recovery"){if(!active)return {error:"NOT_ACTIVE"};recoveryCodes=newRecoveryCodes();const fresh=await tx.setting.findUniqueOrThrow({where:{key}});await tx.setting.update({where:{key},data:{value:JSON.stringify({...JSON.parse(fresh.value),recovery:recoveryCodes.map(recoveryDigest)})}});}
 if(d.action==="enable"){if(active)return {error:"ALREADY_ACTIVE"};const s=await tx.setting.findUnique({where:{key:pending}});if(!s||s.category!=="TOTP_PENDING"||s.isPublic)return {error:"EXPIRED"};const v=JSON.parse(s.value),step=totpStep(decryptSecret(v.secret),d.code||"");if(v.expires<Date.now()||step===null)return {error:"CODE"};recoveryCodes=newRecoveryCodes();const value=JSON.stringify({secret:v.secret,lastStep:step,recovery:recoveryCodes.map(recoveryDigest)});await tx.setting.upsert({where:{key},create:{key,category:"TOTP_ACTIVE",isPublic:false,value},update:{category:"TOTP_ACTIVE",value}});await tx.setting.delete({where:{key:pending}});}
 if(d.action==="disable"){if(!active)return {error:"NOT_ACTIVE"};if(u.role!=="CLIENT"&&process.env.AXYON_ADMIN_TOTP_REQUIRED==="true")return {error:"REQUIRED"};await tx.setting.delete({where:{key}});}
 await revokeSessions(tx,u.id);await tx.auditLog.create({data:{userId:u.id,action:d.action==="enable"?"TOTP_ENABLED":d.action==="disable"?"TOTP_DISABLED":d.action==="recovery"?"RECOVERY_CODES_ROTATED":"SESSIONS_REVOKED",entityType:"USER",entityId:u.id}});return {success:true,reauthenticate:true,recoveryCodes};
 });
 return reply(result,"error" in result?403:200);
 }catch{return reply({error:"SECURITY_FAILED"},500);}}
