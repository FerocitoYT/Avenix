import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { OFFICIAL_CATALOG } from "@/lib/catalog";
import { paypalSettings } from "@/lib/paypal-settings";

import {randomUUID} from "node:crypto";

export const dynamic = "force-dynamic";

const checkoutSchema = z.object({
  planId: z.string().min(1, "Plan requerido"),
  customerName: z.string().min(2, "Nombre requerido"),
  customerEmail: z.string().email("Correo electrónico no válido"),
  companyName: z.string().optional(),
  taxId: z.string().optional(),
  paymentMethod: z.enum(["VENPAYR", "PAYPAL"]),
  notes: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const validated = checkoutSchema.parse(body);

    const email = validated.customerEmail.toLowerCase().trim();

    // 1. Identify or create User
    const currentUser=await getCurrentUser();
    if(!currentUser)return NextResponse.json({error:"Inicia sesión o crea una cuenta antes de contratar."},{status:401});
    if(currentUser.email.toLowerCase()!==email)return NextResponse.json({error:"El correo debe coincidir con tu cuenta."},{status:400});
    // 2. Identify Product & Price
    let selectedPrice: any = null;
    let selectedProduct: any = null;

    for (const prod of OFFICIAL_CATALOG) {
      const p = prod.prices.find((pr) => pr.id === validated.planId);
      if (p) {
        selectedPrice = p;
        selectedProduct = prod;
        break;
      }
    }

    // Fallbacks for standard bot plans
    if (!selectedPrice) {
      if (validated.planId === "bot_mensual_9" || validated.planId === "price-bot-monthly") {
        selectedPrice = {
          id: "price-bot-monthly",
          name: "Avenix Bot Mensual",
          billingType: "RECURRING",
          interval: "MONTH",
          priceCents: 900,
          vatIncluded: true,
          vatRatePercent: 21.0,
        };
        selectedProduct = {
          id: "prod-bot-subscription",
          name: "Avenix Bot Multiuso",
          category: "DISCORD_BOT",
        };
      } else if (validated.planId === "bot_anual_70" || validated.planId === "price-bot-annual") {
        selectedPrice = {
          id: "price-bot-annual",
          name: "Avenix Bot Anual",
          billingType: "RECURRING",
          interval: "YEAR",
          priceCents: 7000,
          vatIncluded: true,
          vatRatePercent: 21.0,
        };
        selectedProduct = {
          id: "prod-bot-subscription",
          name: "Avenix Bot Multiuso",
          category: "DISCORD_BOT",
        };
      } else {
        return NextResponse.json(
          { error: "El plan seleccionado no es válido." },
          { status: 400 }
        );
      }
    }

    const totalAmountCents = selectedPrice.priceCents;
    const vatRate = selectedPrice.vatRatePercent || 21.0;
    const baseAmountCents = Math.round(totalAmountCents / (1 + vatRate / 100));
    const vatAmountCents = totalAmountCents - baseAmountCents;
    const paypal = validated.paymentMethod === "PAYPAL" ? await paypalSettings() : null;
    if (paypal && !paypal.enabled) {
      return NextResponse.json({ error: "PayPal no está disponible." }, { status: 503 });
    }
    if (paypal && !["price-bot-monthly", "price-bot-annual"].includes(selectedPrice.id)) {
      return NextResponse.json({ error: "Plan no disponible mediante PayPal." }, { status: 400 });
    }

    const year = new Date().getFullYear();
    const randomSuffix = randomUUID().replace(/-/g,"").slice(0,16);
    const orderNumber = `AVX-${year}-${randomSuffix}`;
    const invoiceNumber = `FAC-${year}-${randomSuffix}`;

    // 3. Create Pending Order in Neon Database
    // El pedido permanece pendiente hasta que VenPayr confirme el pago.
    const order = await prisma.$transaction(async tx=>{const created=await tx.order.create({
      data: {
        orderNumber,
        userId: currentUser.id,
        status: "PENDING",
        totalAmountCents,
        currency: "EUR",
        notes: `Pendiente de confirmación de pago vía ${validated.paymentMethod}. ${validated.notes || ""}`.trim(),
      },
    });

    if (paypal) await tx.setting.create({ data: { key: "paypal:order:" + created.id, value: JSON.stringify({ receiver: paypal.email, planId: selectedPrice.id, amount: totalAmountCents, currency: "EUR" }), category: "PAYMENTS", isPublic: false } });
    return created;});
    // 4. Create Initial Invoice (status: ISSUED / Unpaid)
    if (!paypal) await prisma.invoice.create({
      data: {
        invoiceNumber,
        userId: currentUser.id,
        orderId: order.id,
        amountCents: baseAmountCents,
        vatAmountCents,
        totalAmountCents,
        status: "ISSUED",
        dueDate: new Date(),
        currency: "EUR",
      },
    });

    // Use the canonical production origin for callbacks. NEXT_PUBLIC_APP_URL can
    // be missing or accidentally set to localhost in Vercel production.
    const configuredBaseUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
    const baseUrl =
      process.env.VERCEL_ENV === "production"
        ? "https://www.axyon.es"
        : process.env.VERCEL_URL
          ? `https://${process.env.VERCEL_URL}`
          : configuredBaseUrl || "http://localhost:3000";

    // PayPal hosted payment with IPN confirmation.
    if (validated.paymentMethod === "PAYPAL") {
      const paypalParams = new URLSearchParams({
        cmd: "_xclick",
        business: paypal!.email,
        item_name: `${selectedProduct.name} - ${selectedPrice.name}`,
        item_number: orderNumber,
        amount: (totalAmountCents / 100).toFixed(2),
        currency_code: "EUR",
        no_shipping: "1",
        custom: JSON.stringify({ orderId: order.id, userId: currentUser.id, orderNumber }),
        notify_url: `${baseUrl}/api/webhooks/paypal`,
        return: `${baseUrl}/checkout/success?order=${orderNumber}&gateway=paypal`,
        cancel_return: `${baseUrl}/checkout?plan=${validated.planId}&cancelled=true`,
        rm: "1",
        charset: "utf-8",
      });
      return NextResponse.json({
        success: true,
        orderNumber,
        redirectUrl: `https://www.paypal.com/cgi-bin/webscr?${paypalParams.toString()}`,
      });
    }

    // 5. Checkout alojado de VenPayr (tarjeta y criptomonedas).
    if (validated.paymentMethod === "VENPAYR") {
      const apiKey = process.env.VENPAYR_API_KEY;
      if (!apiKey) return NextResponse.json({ error: "VenPayr no está configurado. Falta VENPAYR_API_KEY." }, { status: 503 });
      const checkout = await fetch("https://dash.venpayr.com/api/v1/checkout/init/product", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          cart: [{ product: { name: `${selectedProduct.name} — ${selectedPrice.name}`, price: totalAmountCents / 100, external_id: orderNumber, delivery_type: "digital" }, quantity: 1 }],
          customer: { email: currentUser.email, name: validated.customerName },
          return_url: `${baseUrl}/checkout/success?order=${orderNumber}&gateway=venpayr`,
          webhook_url: `${baseUrl}/api/webhooks/venpayr`,
          metadata: { order_id: order.id, order_number: orderNumber, user_id: currentUser.id, plan_id: selectedPrice.id, amount_cents: String(totalAmountCents) },
        }),
      });
      const result = await checkout.json();
      if (!checkout.ok || !result.checkout_url || !result.pay_ref || !String(result.checkout_url).startsWith("https://")) {
        console.error("VenPayr checkout initialization failed", result);
        return NextResponse.json({ error: "No se pudo iniciar el pago con VenPayr." }, { status: 502 });
      }
      await prisma.setting.create({ data: { key: "venpayr:order:" + order.id, value: JSON.stringify({ payRef: result.pay_ref, amount: totalAmountCents, currency: "EUR" }), category: "PAYMENTS", isPublic: false } });
      return NextResponse.json({ success: true, orderNumber, redirectUrl: result.checkout_url });
    }


  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.errors[0]?.message || "Datos incompletos en el formulario de compra" },
        { status: 400 }
      );
    }
    console.error("Checkout process error:", err);
    return NextResponse.json(
      { error: err?.message || "Error al procesar la contratación." },
      { status: 500 }
    );
  }
}
