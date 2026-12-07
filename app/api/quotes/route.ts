import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authLimit, clientIp } from "@/lib/auth-rate-limit";
import { getCurrentUser, requireStaff } from "@/lib/auth";

const quoteSchema = z.object({
  serviceType: z.string().min(1).max(100),
  selectedFeatures: z.array(z.string().max(200)).max(50).default([]),
  estimatedBudget: z.string().min(1).max(100),
  timeline: z.string().max(100).optional(),
  name: z.string().min(2, "El nombre debe tener al menos 2 caracteres").max(100),
  email: z.string().max(254).email("Correo electrónico no válido"),
  discordTag: z.string().max(100).optional(),
  company: z.string().max(100).optional(),
  description: z.string().min(10, "La descripción debe tener al menos 10 caracteres").max(4000),
});

export async function POST(req: Request) {
  try {
    if (!await authLimit("quote-ip", clientIp(req), 10, 3600)) return NextResponse.json({error:"Demasiadas solicitudes"},{status:429,headers:{"Retry-After":"3600"}});
    const body = await req.json();
    const validated = quoteSchema.parse(body);

    const currentUser = await getCurrentUser();

    const year = new Date().getFullYear();
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const quoteNumber = `PRES-${year}-${randomSuffix}`;

    let savedQuote = {
      id: "quote-" + Date.now(),
      quoteNumber,
      status: "PENDING",
    };

    try {
      savedQuote = await prisma.quote.create({
        data: {
          quoteNumber,
          userId: currentUser?.id,
          guestName: validated.name,
          guestEmail: validated.email,
          guestCompany: validated.company,
          serviceType: validated.serviceType,
          estimatedBudget: validated.estimatedBudget,
          projectDescription: validated.description,
          selectedFeatures: [
            ...validated.selectedFeatures,
            ...(validated.discordTag ? [`Discord: ${validated.discordTag}`] : []),
            ...(validated.timeline ? [`Plazo: ${validated.timeline}`] : []),
          ],
          status: "PENDING",
        },
      });

      // Audit log
      await prisma.auditLog.create({
        data: {
          userId: currentUser?.id,
          action: "QUOTE_REQUEST_CREATED",
          entityType: "QUOTE",
          entityId: savedQuote.id,
          detailsJson: {
            quoteNumber,
            serviceType: validated.serviceType,
            email: validated.email,
          },
        },
      }).catch(() => undefined);
    } catch (dbErr) {
      return NextResponse.json({error:"No se pudo guardar el presupuesto"},{status:503});
    }

    return NextResponse.json({
      success: true,
      quote: savedQuote,
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.errors[0]?.message || "Datos incorrectos en la solicitud" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Error al procesar el presupuesto" },
      { status: 500 }
    );
  }
}

export const dynamic = "force-dynamic";

export async function GET() {
  try { await requireStaff(); } catch { return NextResponse.json({error:"Acceso no autorizado"},{status:403}); }
  try {
    const quotes = await prisma.quote.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return NextResponse.json({ quotes });
  } catch {
    return NextResponse.json({ quotes: [] });
  }
}
