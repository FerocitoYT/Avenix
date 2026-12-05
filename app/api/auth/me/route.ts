import {prisma} from "@/lib/prisma";
import {emailVerificationRequired} from "@/lib/email-verification";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser(true,true);
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  const factor=await prisma.setting.findUnique({where:{key:"security:totp:"+user.id}});return NextResponse.json({ user,emailVerificationRequired:await emailVerificationRequired(user.id),staffEnrollmentRequired:user.role!=="CLIENT"&&process.env.AXYON_ADMIN_TOTP_REQUIRED==="true"&&(!factor||factor.category!=="TOTP_ACTIVE"||factor.isPublic) });
}
