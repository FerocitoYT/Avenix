import {authLimit} from "@/lib/auth-rate-limit";
import {emailVerificationRequired} from "@/lib/email-verification";
import {notifyMail} from "@/lib/transactional-mail";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { OFFICIAL_CATALOG } from "@/lib/catalog";
import {paypalSettings} from "@/lib/paypal-settings";
import {creemLiveReady,premiumCreemReady} from "@/lib/creem";
import {startCreemLiveCheckout} from "@/lib/creem-live";
import {randomUUID} from "node:crypto";

export const dynamic = "force-dynamic";

const checkoutSchema = z.object({
  planId: z.string().min(1, "Plan requerido").max(100),
  customerName: z.string().min(2, "Nombre requerido").max(100),
  customerEmail: z.string().max(254).email("Correo electrónico no válido"),
  companyName: z.string().max(180).optional(),
  taxId: z.string().max(80).optional(),
  paymentMethod: z.enum(["PAYPAL","CREEM"]),
  notes: z.string().max(1000).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const validated = checkoutSchema.parse(body);

    const email = validated.customerEmail.toLowerCase().trim();

    // 1. Identify or create User
    const currentUser=await getCurrentUser();
    if(!currentUser)return NextResponse.json({error:"Inicia sesión o crea una cuenta antes de contratar."},{status:401});
    if(!await authLimit("checkout-create",currentUser.id,10,900))return NextResponse.json({error:"Demasiadas solicitudes"},{status:429,headers:{"Retry-After":"900"}});
    if(await emailVerificationRequired(currentUser.id))return NextResponse.json({error:"Verifica tu correo antes de contratar."},{status:403});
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

    const premium=selectedPrice.id==="price-axyon-premium-monthly";
    if(premium&&(validated.paymentMethod!=="CREEM"||!premiumCreemReady()))return NextResponse.json({error:"Premium todavía no disponible."},{status:409});
    if(!premium&&(selectedProduct.isAvailable===false||selectedPrice.isAvailable===false))return NextResponse.json({error:"Este plan todavía no está disponible para contratar."},{status:409});
    const totalAmountCents = selectedPrice.priceCents;
    if(validated.paymentMethod==="CREEM"){if(!creemLiveReady())return NextResponse.json({error:"Creem todavía no está disponible."},{status:503});return NextResponse.json(await startCreemLiveCheckout(currentUser,selectedPrice.id,totalAmountCents));}
    const paypal=validated.paymentMethod==="PAYPAL"?await paypalSettings():null;
    if(paypal&&!paypal.enabled)return NextResponse.json({error:"PayPal no está disponible."},{status:503});
    if(paypal&&!["price-bot-monthly","price-bot-annual"].includes(selectedPrice.id))return NextResponse.json({error:"Plan no disponible mediante PayPal."},{status:400});
    const year = new Date().getFullYear();
    const randomSuffix = randomUUID().replace(/-/g,"").slice(0,16);
    const orderNumber = `AVX-${year}-${randomSuffix}`;

    // 3. Create Pending Order in Neon Database
    // Note: The order stays PENDING and will NOT be activated until PayPal IPN confirms payment!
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

    if(paypal)await tx.setting.create({data:{key:"paypal:order:"+created.id,value:JSON.stringify({receiver:paypal.email,planId:selectedPrice.id,amount:totalAmountCents,currency:"EUR"}),category:"PAYMENTS",isPublic:false}});
    return created;});
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    // PayPal alternative for personalized plans.
    if (validated.paymentMethod === "PAYPAL") {
      const paypalBase = "https://www.paypal.com/cgi-bin/webscr";
      const receiverEmail = paypal!.email;
      const paypalParams = new URLSearchParams({
        cmd: "_xclick",
        business: receiverEmail,
        item_name: `${selectedProduct.name} - ${selectedPrice.name}`,
        item_number: orderNumber,
        amount: (totalAmountCents / 100).toFixed(2),
        currency_code: "EUR",
        no_shipping: "1",
        custom: JSON.stringify({
          orderId: order.id,
          userId: currentUser.id,
          orderNumber,
        }),
        notify_url: "https://www.axyon.es/api/webhooks/paypal",
        return: `${baseUrl}/checkout/success?order=${orderNumber}&gateway=paypal`,
        cancel_return: `${baseUrl}/checkout?plan=${validated.planId}&cancelled=true`,
        rm: "1",
        charset: "utf-8",
      });

      await notifyMail({userId:currentUser.id,kind:"pending",reference:order.id});
      const paypalUrl = `${paypalBase}?${paypalParams.toString()}`;

      const response = NextResponse.json({
        success: true,
        orderNumber,
        redirectUrl: paypalUrl,
      });



      return response;
    }

    return NextResponse.json(
      { error: "Método de pago no válido." },
      { status: 400 }
    );
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.errors[0]?.message || "Datos incompletos en el formulario de compra" },
        { status: 400 }
      );
    }
    console.error("Checkout process failed");
    return NextResponse.json(
      { error: "Error al procesar la contratación." },
      { status: 500 }
    );
  }
}
