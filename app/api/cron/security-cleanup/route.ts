import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
export const dynamic="force-dynamic";
export async function GET(req:Request){const secret=process.env.CRON_SECRET;if(!secret||req.headers.get("authorization")!=="Bearer "+secret)return NextResponse.json({error:"AUTH"},{status:401});const result=await prisma.setting.deleteMany({where:{isPublic:false,OR:[{category:"TOTP_PENDING",updatedAt:{lt:new Date(Date.now()-86400000)}},{category:"AUTH_RATE_LIMIT",updatedAt:{lt:new Date(Date.now()-86400000)}},{category:"SESSION_REVOKED",updatedAt:{lt:new Date(Date.now()-8*86400000)}}]}});return NextResponse.json({removed:result.count});}
