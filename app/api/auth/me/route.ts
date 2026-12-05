import {emailVerificationRequired} from "@/lib/email-verification";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser(true);
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({ user,emailVerificationRequired:await emailVerificationRequired(user.id) });
}
