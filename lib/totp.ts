import {createHmac,randomBytes,timingSafeEqual} from "node:crypto";
import {encryptSecret,decryptSecret} from "@/lib/crypto";
import {prisma} from "@/lib/prisma";
const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function newTotpSecret(){const bytes=randomBytes(20);let bits=0,value=0,out="";for(const b of Array.from(bytes)){value=(value<<8)|b;bits+=8;while(bits>=5){out+=alphabet[(value>>>(bits-5))&31];bits-=5;}}if(bits)out+=alphabet[(value<<(5-bits))&31];return out;}
function decode(s:string){let bits=0,value=0;const out:number[]=[];for(const c of s){const i=alphabet.indexOf(c);if(i<0)throw Error("SECRET");value=(value<<5)|i;bits+=5;if(bits>=8){out.push((value>>>(bits-8))&255);bits-=8;}}return Buffer.from(out);}
export function totpStep(secret:string,code:string,now=Date.now()){if(!/^\d{6}$/.test(code))return null;const current=Math.floor(now/30000);for(const step of [current,current-1,current+1]){const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(step));const hash=createHmac("sha1",decode(secret)).update(counter).digest();const offset=hash[hash.length-1]&15;const expected=String((hash.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,"0");if(timingSafeEqual(Buffer.from(expected),Buffer.from(code)))return step;}return null;}
export const totpKey=(id:string)=>"security:totp:"+id;
export async function totpEnabled(id:string){const row=await prisma.setting.findUnique({where:{key:totpKey(id)}});return !!row&&row.category==="TOTP_ACTIVE"&&!row.isPublic;}
export async function consumeTotp(id:string,code:string){return prisma.$transaction(async tx=>{const key=totpKey(id);await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))::text AS locked`;const row=await tx.setting.findUnique({where:{key}});if(!row||row.category!=="TOTP_ACTIVE"||row.isPublic)return false;const v=JSON.parse(row.value);const step=totpStep(decryptSecret(v.secret),code);if(step===null||step<=v.lastStep)return false;await tx.setting.update({where:{key},data:{value:JSON.stringify({...v,lastStep:step})}});return true;});}
export {encryptSecret,decryptSecret};
