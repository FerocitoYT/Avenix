import { prisma } from "@/lib/prisma";
import { queuePaymentLogsForUser } from "@/lib/discord-log-events";

export interface FulfillOrderParams {
  orderId?: string;
  orderNumber?: string;
  userId?: string;
  paymentGateway: "STRIPE" | "PAYPAL";
  gatewayTransactionId: string;
  amountPaidCents: number;
  planId?: string;
  planName?: string;
  notes?: string;
}

/**
 * Centralized, idempotent order fulfillment engine.
 * Only called when a verified payment event is confirmed via Stripe Webhook or PayPal IPN.
 */
export async function fulfillOrder(params: FulfillOrderParams) {
  const {
    orderId,
    orderNumber,
    userId,
    paymentGateway,
    gatewayTransactionId,
    amountPaidCents,
    planId,
    planName,
  } = params;

  const result = await prisma.$transaction(async tx => {
    // Shared invoice lock also serializes concurrent fulfillment requests.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(8242091)::text AS locked`;
    // 1. Locate Order
    let order = null;
    if (orderId) {
      order = await tx.order.findUnique({
        where: { id: orderId },
        include: { user: true, invoices: true, services: true },
      });
    }
  
    if (!order && orderNumber) {
      order = await tx.order.findUnique({
        where: { orderNumber },
        include: { user: true, invoices: true, services: true },
      });
    }
  
    // Never synthesize orders from payment metadata. Only pre-existing orders qualify.
    if (!order) throw new Error("Payment order not found");
    if ((orderId && order.id !== orderId) || (orderNumber && order.orderNumber !== orderNumber) ||
        (userId && order.userId !== userId)) throw new Error("Payment order identity mismatch");
    if (order.currency !== "EUR" || !Number.isSafeInteger(amountPaidCents) || amountPaidCents <= 0 ||
        order.totalAmountCents !== amountPaidCents) throw new Error("Payment amount or currency mismatch");
    if (!["PENDING", "ACCEPTED", "COMPLETED"].includes(order.status)) throw new Error("Order status not eligible for fulfillment");
    if (!gatewayTransactionId || gatewayTransactionId.length > 200) throw new Error("Invalid payment reference");
  
    const effectiveUserId = order.userId;
  
    // 2. Idempotency Check:
    // If a ready-made bot order is already completed (or an older record is still ACCEPTED)
    // and has a provisioned service, do not duplicate provision.
    const existingService = await tx.service.findFirst({
      where: { orderId: order.id },
      include: { botInstance: true },
    });
  
    if (existingService) {
      if (!["ACCEPTED","COMPLETED"].includes(order.status) || existingService.userId !== order.userId || !existingService.botInstance || !await tx.subscription.findFirst({where:{serviceId:existingService.id,userId:order.userId}}) || !await tx.botConfiguration.findUnique({where:{botInstanceId:existingService.botInstance.id}})) throw new Error("Existing service requires manual reconciliation");
      const reference = paymentGateway === "STRIPE" ? gatewayTransactionId : "PAYPAL-" + gatewayTransactionId;
      if (!order.invoices.some(i => i.status === "PAID" && i.stripePaymentIntentId === reference)) throw new Error("Payment reference mismatch");
      return {
        success: true,
        alreadyFulfilled: true,
        order,
        service: existingService,
        message: "La orden ya había sido cumplida previamente de forma idempotente.",
      };
    }
  
    if (order.status === "COMPLETED") throw new Error("Completed order missing service");
  
    // 4. Update or Create Invoice (mark as PAID)
    const totalCents = order.totalAmountCents;
    const baseCents = Math.round(totalCents / 1.21);
    const vatCents = totalCents - baseCents;
    const paymentRef = paymentGateway === "STRIPE" ? gatewayTransactionId : "PAYPAL-" + gatewayTransactionId;
    const invoice = await (async () => {
      const previousPayment = await tx.invoice.findFirst({where:{stripePaymentIntentId:paymentRef}});
      if(previousPayment && previousPayment.orderId !== order.id) throw new Error("Payment already assigned to another order");
      const existing = await tx.invoice.findFirst({where:{orderId:order.id}});
      if(existing?.status==="PAID"){
        if(existing.stripePaymentIntentId !== paymentRef) throw new Error("Order already paid using another reference");
        return existing;
      }
      if(existing)return tx.invoice.update({where:{id:existing.id},data:{status:"PAID",paidAt:new Date(),stripePaymentIntentId:paymentRef}});
      const year = new Intl.DateTimeFormat("en",{year:"numeric",timeZone:"Europe/Madrid"}).format(new Date());
      const prefix = "FAC-A-"+year+"-";
      const rows=await tx.invoice.findMany({where:{invoiceNumber:{startsWith:prefix}},select:{invoiceNumber:true}});
      const next=1+rows.reduce((max,r)=>Math.max(max,Number(r.invoiceNumber.slice(prefix.length))||0),0);
      return tx.invoice.create({data:{invoiceNumber:prefix+String(next).padStart(6,"0"),userId:effectiveUserId,orderId:order.id,amountCents:baseCents,vatAmountCents:vatCents,totalAmountCents:totalCents,status:"PAID",paidAt:new Date(),dueDate:new Date(),currency:order.currency,stripePaymentIntentId:paymentRef}});
    })();
  
    // 3. Payment accepted. Ready-made bot orders will be marked COMPLETED after provisioning.
    let updatedOrder = await tx.order.update({
      where: { id: order.id, status: order.status },
      data: {
        status: "ACCEPTED",
        notes: `${order.notes ? order.notes + " | " : ""}Pago verificado por ${paymentGateway} (Txn: ${gatewayTransactionId})`,
      },
    });
  
    // 5. Provision Service & BotInstance
    const service = await (async () => {
      // Determine interval and plan name
      const isAnnual =
        planId === "price-bot-annual" ||
        planId === "bot_anual_70" ||
        totalCents >= 5000;
  
      const resolvedPlanName =
        planName || (isAnnual ? "Avenix Bot Anual" : "Avenix Bot Mensual");
  
      const renewalDate = new Date();
      if (isAnnual) {
        renewalDate.setFullYear(renewalDate.getFullYear() + 1);
      } else {
        renewalDate.setMonth(renewalDate.getMonth() + 1);
      }
  
      const randomBotNum = Math.floor(1000 + Math.random() * 9000);
  
      const service = await tx.service.create({
        data: {
          userId: effectiveUserId,
          orderId: order.id,
          name: `Avenix Bot (${resolvedPlanName})`,
          serviceType: "DISCORD_BOT",
          status: "ACTIVE",
          planName: resolvedPlanName,
          renewalDate,
          monthlyCostCents: isAnnual ? 7000 : 900,
        },
        include: { botInstance: true },
      });
  
      // Provision running BotInstance
      const botInst = await tx.botInstance.create({
        data: {
          serviceId: service.id,
          name: `Avenix Bot #${randomBotNum}`,
          status: "RUNNING",
          nodeHost: "eu-node-01.avenix.dev",
          memoryLimitMb: 512,
          memoryUsageMb: 142,
          cpuLimitPercent: 50,
          cpuUsagePercent: 3.2,
          uptimeSeconds: 60,
          currentLogs: [
            `[${new Date().toISOString()}] [INFO] [Core] Pago verificado con éxito vía ${paymentGateway} (Txn: ${gatewayTransactionId}).`,
            `[${new Date().toISOString()}] [INFO] [Core] Instancia Avenix Bot desplegada en nodo eu-node-01.avenix.dev.`,
            `[${new Date().toISOString()}] [INFO] [Auth] Licencia y suscripción activada para el pedido ${order.orderNumber}.`,
            `[${new Date().toISOString()}] [INFO] [Gateway] Shard 0 inicializado y listo para conectar con Discord.`,
          ],
        },
      });
  
      // Create BotConfiguration
      await tx.botConfiguration.create({
        data: {
          botInstanceId: botInst.id,
          prefix: "!",
          embedColorHex: "#3B82F6",
          modulesEnabled: ["moderation", "tickets", "utility"],
        },
      });
  
      // Create Subscription record
      await tx.subscription.create({
        data: {
          userId: effectiveUserId,
          serviceId: service.id,
          planName: resolvedPlanName,
          amountCents: totalCents,
          interval: isAnnual ? "YEAR" : "MONTH",
          status: "ACTIVE",
          currentPeriodStart: new Date(),
          currentPeriodEnd: renewalDate,
          stripeSubscriptionId:
            paymentGateway === "STRIPE" && gatewayTransactionId.startsWith("sub_")
              ? gatewayTransactionId
              : undefined,
        },
      });
      return service;
    })();
  
    // Standard Axyon bots are ready-made products: once the service has been
    // provisioned there is no development/review phase. Complete the order immediately.
    const isReadyMadeBot = service.serviceType === "DISCORD_BOT" && (
      planId === "price-bot-monthly" ||
      planId === "price-bot-annual" ||
      planId === "bot_mensual_9" ||
      planId === "bot_anual_70" ||
      ["mensual", "anual", "avenix bot mensual", "avenix bot anual"].includes(service.planName.toLowerCase())
    );
    if (isReadyMadeBot && updatedOrder.status !== "COMPLETED") {
      updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: { status: "COMPLETED" },
      });
    }
  
    // 6. User Notification
    await tx.notification.create({
      data: {
        userId: effectiveUserId,
        title: "¡Pago verificado y bot activado!",
        message: `Tu pago de ${(totalCents / 100).toFixed(2)} € ha sido verificado satisfactoriamente mediante ${paymentGateway}. Tu bot de Discord ya se encuentra en ejecución en tu panel Avenix Control.`,
        type: "ORDER",
        link: "/dashboard/bots",
      },
    });
  
    // 7. Audit Log
    await tx.auditLog.create({
      data: {
        userId: effectiveUserId,
        action: `${paymentGateway}_PAYMENT_CONFIRMED_AND_FULFILLED`,
        entityType: "ORDER",
        entityId: order.id,
        detailsJson: {
          orderNumber: order.orderNumber,
          invoiceNumber: invoice?.invoiceNumber,
          gateway: paymentGateway,
          gatewayTransactionId,
          amountPaidCents: totalCents,
          serviceId: service.id,
        },
      },
    });
  
    return {
      success: true,
      order: updatedOrder,
      invoice,
      service,
    };
  }, {maxWait:10000,timeout:30000});
  if (!("alreadyFulfilled" in result)) {
    await queuePaymentLogsForUser({
      userId:result.order.userId,
      title:"Pago confirmado",
      description:"Pago confirmado para el pedido "+result.order.orderNumber,
      metadata:{orderId:result.order.id,gateway:paymentGateway,serviceId:result.service.id}
    }).catch(()=>undefined);
  }
  return result;
}
