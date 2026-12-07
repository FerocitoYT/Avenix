import {sessionVersion} from "@/lib/session-state";
import {totpEnabled,consumeTotp} from "@/lib/totp";
import {authLimit,clientIp} from "@/lib/auth-rate-limit";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword, signToken, setSessionCookie } from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().max(254).email("Correo electrónico no válido"),
  password: z.string().min(1).max(1024),
  totp:z.string().max(27).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, password,totp } = loginSchema.parse(body);

    if(!await authLimit("login-ip",clientIp(req),40,900)||!await authLimit("login-account",email.toLowerCase().trim(),10,900))return NextResponse.json({error:"Demasiados intentos. Inténtalo más tarde."},{status:429,headers:{"Retry-After":"900"}});
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    const authenticatedVersion = user ? await sessionVersion(user.id) : "0";
    const isValid = await verifyPassword(password, user?.passwordHash || "$2b$12$C6UzMDM.H6dfI/f/IKcEe.5v/3Kc7z/FH8JXn4kYTrJDrmZoBvGQW");
    if (!user || !user.passwordHash || !user.isActive || !isValid) {
      return NextResponse.json({error:"Credenciales de acceso incorrectas"},{status:401});
    }

    const enabled=await totpEnabled(user.id);
    if(enabled&&(!totp||!await consumeTotp(user.id,totp)))return NextResponse.json({error:"Introduce un código válido de tu autenticador.",totpRequired:true},{status:401});
    const sessionPayload = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      discordId: user.discordId,
      discordUsername: user.discordUsername,
      companyName: user.companyName,
    };

    const fresh=await prisma.user.findUnique({where:{id:user.id},select:{passwordHash:true,isActive:true,role:true}});
    if(!fresh?.isActive || fresh.passwordHash!==user.passwordHash || fresh.role!==user.role || authenticatedVersion!==await sessionVersion(user.id))return NextResponse.json({error:"Credenciales de acceso incorrectas"},{status:401});
    const token = await signToken(sessionPayload, authenticatedVersion);
    await setSessionCookie(token);

    // Audit log
    try {
      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: "USER_LOGIN_SUCCESS",
          entityType: "USER",
          entityId: user.id,
          detailsJson: { email: user.email, role: user.role },
        },
      });
    } catch {}

    const response = NextResponse.json({
      success: true,
      user: sessionPayload,
    });

    response.cookies.set("avenix_session_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.errors[0]?.message || "Datos incorrectos" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Error de servidor al iniciar sesión" },
      { status: 500 }
    );
  }
}
