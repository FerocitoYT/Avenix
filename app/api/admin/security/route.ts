import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {requireAdmin} from "@/lib/auth";
export const dynamic="force-dynamic";
export async function GET(){try{await requireAdmin();const since=new Date(Date.now()-86400000);const [limited,revoked,staff,totp,events,pending]=await Promise.all([
prisma.setting.count({where:{category:"AUTH_RATE_LIMIT",isPublic:false,updatedAt:{gte:since}}}),
prisma.setting.count({where:{category:"SESSION_REVOKED",isPublic:false,updatedAt:{gte:since}}}),
prisma.user.findMany({where:{role:{in:["ADMIN","EMPLOYEE"]},isActive:true},select:{id:true}}),
prisma.setting.findMany({where:{category:"TOTP_ACTIVE",isPublic:false},select:{key:true}}),
prisma.auditLog.findMany({where:{createdAt:{gte:since},action:{in:["ACCOUNT_PERMISSIONS_UPDATED","SESSIONS_REVOKED","TOTP_ENABLED","TOTP_DISABLED","RECOVERY_CODES_ROTATED"]}},select:{action:true,createdAt:true},orderBy:{createdAt:"desc"},take:50}),
prisma.order.count({where:{status:"PENDING",orderNumber:{startsWith:"AVX-C-"},createdAt:{lte:new Date(Date.now()-600000)}}})
]);const keys=new Set(totp.map(x=>x.key));return NextResponse.json({rateLimitBuckets:limited,revokedSessions:revoked,staff:staff.length,staffProtected:staff.filter(u=>keys.has("security:totp:"+u.id)).length,pendingCreemOrders:pending,events},{headers:{"Cache-Control":"private, no-store"}});}catch{return NextResponse.json({error:"UNAVAILABLE"},{status:403});}}
