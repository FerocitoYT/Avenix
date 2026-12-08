import { timingSafeEqual, createHash } from "node:crypto";
import { authLimit, clientIp } from "@/lib/auth-rate-limit";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, signToken, setSessionCookie, ensureCatalogInitialized } from "@/lib/auth";

const setupAdminSchema = z.object({
  setupToken: z.string().min(8, "Token de configuración requerido").max(512),
  name: z.string().min(2, "El nombre debe tener al menos 2 caracteres").max(100),
  email: z.string().max(254).email("Correo electrónico no válido"),
  password: z.string().min(10, "La contraseña de administrador debe tener al menos 10 caracteres").refine(v=>Buffer.byteLength(v,"utf8")<=72,"Contraseña demasiado larga"),
});

export async function POST(req: Request) {
  try {
    if(process.env.AXYON_INITIAL_SETUP_ENABLED!=="true")return NextResponse.json({error:"No disponible"},{status:404});
    if (!await authLimit("setup-admin-ip",clientIp(req),5,900)) return NextResponse.json({error:"Demasiadas solicitudes"},{status:429,headers:{"Retry-After":"900"}});
    const body = await req.json();
    const validated = setupAdminSchema.parse(body);

    const expectedToken = process.env.ADMIN_INITIAL_SETUP_TOKEN;
    if (!expectedToken || expectedToken.length<32 || !timingSafeEqual(createHash("sha256").update(validated.setupToken).digest(),createHash("sha256").update(expectedToken).digest())) {
      return NextResponse.json(
        { error: "Token de inicialización de administrador no válido o no configurado en .env" },
        { status: 403 }
      );
    }

    // Check if an admin already exists
    const existingAdmin = await prisma.user.findFirst({
      where: { role: "ADMIN" },
    });

    if (existingAdmin) {
      return NextResponse.json(
        {
          error:
            "El sistema ya cuenta con un administrador inicial registrado. Por motivos de seguridad este procedimiento está permanentemente cerrado.",
        },
        { status: 400 }
      );
    }

    // Initialize initial catalog products and prices if not already seeded
    try {
      await ensureCatalogInitialized();
    } catch (e) {
      console.warn("Catalog initialization note:", e);
    }

    const passwordHash = await hashPassword(validated.password);
    const email = validated.email.toLowerCase().trim();

    const adminUser = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('avenix-initial-admin'))::text AS locked`;
      if (await tx.user.findFirst({where:{role:"ADMIN"}})) return null;
      if (await tx.user.findUnique({where:{email}})) return null;
      return tx.user.create({data:{name:validated.name,email,passwordHash,role:"ADMIN",isActive:true}});
    });
    if (!adminUser) return NextResponse.json({error:"Inicialización no disponible"},{status:409});

    try {
      await prisma.auditLog.create({
        data: {
          userId: adminUser.id,
          action: "INITIAL_SUPERADMIN_SETUP_COMPLETED",
          entityType: "USER",
          entityId: adminUser.id,
          detailsJson: { email: adminUser.email },
        },
      });
    } catch (auditErr) {
      console.warn("Audit log creation warning:", auditErr);
    }

    const sessionPayload = {
      id: adminUser.id,
      email: adminUser.email,
      name: adminUser.name,
      role: adminUser.role,
      discordId: null,
      discordUsername: null,
      companyName: "Avenix Staff",
    };

    const token = await signToken(sessionPayload);
    try {
      await setSessionCookie(token);
    } catch {}

    const response = NextResponse.json({
      success: true,
      message: "Superadministrador inicial configurado con éxito.",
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
    console.error("Error in setup-admin:", err);
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.errors[0]?.message || "Datos incorrectos" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Error interno al inicializar el administrador" },
      { status: 500 }
    );
  }
}
