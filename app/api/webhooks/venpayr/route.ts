import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual, createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { fulfillOrder } from "@/lib/fulfillment";

export const dynamic = "force-dynamic";
const reply = (status: number) => NextResponse.json({ received: status === 200 }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  try {
    const raw = await req.text();
    if (!raw || raw.length > 65536) return reply(400);
    const apiKey = process.env.VENPAYR_API_KEY;
    const signingSecret = process.env.VENPAYR_WEBHOOK_SECRET;
    const signature = req.headers.get("x-venpayr-signature") || "";
    if (!apiKey || !signingSecret) return reply(503);
    if (!/^[a-f0-9]{64}$/i.test(signature)) return reply(400);
    const expected = createHmac("sha256", signingSecret).update(raw).digest();
    const received = Buffer.from(signature, "hex");
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) return reply(400);

    const event = JSON.parse(raw);
    const eventType = event.type || event.event;
    if (!["payment.completed", "payment.failed"].includes(eventType)) return reply(200);
    if (eventType === "payment.failed") return reply(200);
    const data = event.data || event;
    const payRef = data.pay_ref || data.payment_ref || data.reference;
    const metadata = data.metadata || event.metadata || {};
    const orderId = metadata.order_id;
    if (typeof payRef !== "string" || typeof orderId !== "string") return reply(400);

    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order || order.currency !== "EUR") return reply(400);
    const setting = await prisma.setting.findUnique({ where: { key: "venpayr:order:" + order.id } });
    if (!setting) return reply(400);
    const expectedPayment = JSON.parse(setting.value);
    if (expectedPayment.payRef !== payRef || expectedPayment.amount !== order.totalAmountCents) return reply(400);

    // Confirm payment state and amount directly with VenPayr before provisioning.
    const verifiedResponse = await fetch("https://dash.venpayr.com/api/v1/checkout/verify/" + encodeURIComponent(payRef), {
      headers: { Authorization: "Bearer " + apiKey, Accept: "application/json" },
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
    if (!verifiedResponse.ok) return reply(503);
    const verification = await verifiedResponse.json();
    const amount = Number(verification.original_amount);
    if (verification.verified !== true || !Number.isFinite(amount) || Math.round(amount * 100) !== order.totalAmountCents) return reply(400);

    if (order.status === "ACCEPTED" || order.status === "COMPLETED") return reply(200);

    const eventKey = "venpayr:event:" + createHash("sha256").update(payRef).digest("hex");
    const claim = await prisma.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(8242093)`;
      const prior = await tx.setting.findUnique({ where: { key: eventKey } });
      if (prior?.value === "done") return "done";
      if (prior) return "busy";
      await tx.setting.create({ data: { key: eventKey, value: "processing", category: "PAYMENTS", isPublic: false } });
      return "claimed";
    });
    if (claim === "done") return reply(200);
    if (claim !== "claimed") return reply(503);

    try {
      await fulfillOrder({
        orderId: order.id,
        paymentGateway: "VENPAYR",
        gatewayTransactionId: payRef,
        amountPaidCents: order.totalAmountCents,
        planId: metadata.plan_id,
        notes: "Pago verificado mediante VenPayr",
      });
      await prisma.setting.update({ where: { key: eventKey }, data: { value: "done" } });
      return reply(200);
    } catch (error) {
      await prisma.setting.delete({ where: { key: eventKey } }).catch(() => {});
      throw error;
    }
  } catch (error) {
    console.error("[VenPayr webhook] Processing failed:", error);
    return reply(503);
  }
}

export async function GET() {
  return NextResponse.json({ status: "ok", service: "venpayr-webhook", methods: ["POST"] }, { headers: { "Cache-Control": "no-store" } });
}
