import { authLimit, clientIp } from "@/lib/auth-rate-limit";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const contactSchema = z.object({
  name: z.string().min(2, "El nombre debe tener al menos 2 caracteres").max(100),
  email: z.string().max(254).email("Correo electrónico no válido"),
  serviceType: z.string().min(1).max(100),
  estimatedBudget: z.string().max(100).optional(),
  description: z.string().min(10, "La descripción debe tener al menos 10 caracteres").max(4000),
  attachmentName: z.string().max(300).optional(),
});

export async function POST(req: Request) {
  try {
    if (!await authLimit("contact-ip", clientIp(req), 10, 3600)) return NextResponse.json({error:"Demasiadas solicitudes"},{status:429,headers:{"Retry-After":"3600"}});
    const body = await req.json();
    const validated = contactSchema.parse(body);

    // Save as a pending Quote / Inquiry in database
    let savedQuote;
    try {
      const year = new Date().getFullYear();
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const quoteNumber = `INQ-${year}-${randomSuffix}`;

      savedQuote = await prisma.quote.create({
        data: {
          quoteNumber,
          guestName: validated.name,
          guestEmail: validated.email,
          serviceType: validated.serviceType,
          estimatedBudget: validated.estimatedBudget || "Por definir",
          projectDescription: validated.description,
          selectedFeatures: validated.attachmentName ? [`Adjunto: ${validated.attachmentName}`] : [],
          status: "PENDING",
        },
      });

      // Also create an audit log
      await prisma.auditLog.create({
        data: {
          action: "CONTACT_INQUIRY_RECEIVED",
          entityType: "QUOTE",
          entityId: savedQuote.id,
          detailsJson: {
            email: validated.email,
            serviceType: validated.serviceType,
          },
        },
      }).catch(() => undefined);
    } catch (dbError) {
      return NextResponse.json({error:"No se pudo guardar la consulta"},{status:503});
    }

    return NextResponse.json({
      success: true,
      message: "Consulta recibida correctamente. Nos pondremos en contacto contigo pronto.",
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.errors[0]?.message || "Datos no válidos" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Error interno al procesar el mensaje" },
      { status: 500 }
    );
  }
}
