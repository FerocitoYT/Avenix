import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const orderNumber = searchParams.get("order");
    const orderId = searchParams.get("orderId");

    if (!orderNumber && !orderId) {
      return NextResponse.json(
        { error: "Se requiere order, orderId o session_id" },
        { status: 400 }
      );
    }

    let order = null;

    if (orderNumber) {
      order = await prisma.order.findUnique({
        where: { orderNumber },
        include: { invoices: true, services: { include: { botInstance: true } } },
      });
    } else if (orderId) {
      order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { invoices: true, services: { include: { botInstance: true } } },
      });
    }


    if (!order) {
      return NextResponse.json(
        { error: "Pedido no encontrado" },
        { status: 404 }
      );
    }


    const isPaid = order!.status === "ACCEPTED" || order!.status === "COMPLETED";
    const invoice = order!.invoices?.[0];
    const service = order!.services?.[0];
    const botInstance = service?.botInstance;

    return NextResponse.json({
      success: true,
      orderNumber: order!.orderNumber,
      status: order!.status,
      isPaid,
      totalAmountCents: order!.totalAmountCents,
      currency: order!.currency,
      invoiceNumber: invoice?.invoiceNumber || null,
      invoiceStatus: invoice?.status || null,
      serviceActive: service?.status === "ACTIVE",
      botRunning: botInstance?.status === "RUNNING",
      createdAt: order!.createdAt,
    });
  } catch (err: any) {
    console.error("Error checking order status:", err);
    return NextResponse.json(
      { error: err.message || "Error al comprobar el estado del pedido" },
      { status: 500 }
    );
  }
}
