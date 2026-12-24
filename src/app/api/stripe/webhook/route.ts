import { NextResponse } from "next/server";
import type Stripe from "stripe";

import { env } from "~/env";
import { db } from "~/server/db";
import { getStripe } from "~/server/stripe";

export const runtime = "nodejs";

/** `current_period_end` vive en la suscripción o, en APIs nuevas, en cada item. */
function periodEnd(subscription: Stripe.Subscription): Date | null {
  const seconds =
    subscription.items.data[0]?.current_period_end ??
    (subscription as unknown as { current_period_end?: number }).current_period_end;
  return seconds ? new Date(seconds * 1000) : null;
}

async function syncSubscription(subscription: Stripe.Subscription) {
  const customerId =
    typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
  const isCatalog = subscription.metadata.product === "catalog" ||
    !!env.STRIPE_CATALOG_PRICE_ID && subscription.items.data.some(item => item.price.id === env.STRIPE_CATALOG_PRICE_ID);
  if (isCatalog) {
    const workshop = await db.workshop.findFirst({
      where: { stripeCustomerId: customerId, ...(subscription.metadata.workshopId ? { id: subscription.metadata.workshopId } : {}) },
      select: { id: true },
    });
    if (!workshop) throw new Error("Cliente de catálogo no corresponde al taller");
    const workshopId = workshop.id;
    const current = await db.catalogSubscription.findUnique({ where: { workshopId } });
    if (current?.stripeSubscriptionId && current.stripeSubscriptionId !== subscription.id &&
        ["canceled", "incomplete_expired", "unpaid"].includes(subscription.status)) return;
    await db.catalogSubscription.upsert({
      where: { workshopId },
      create: { workshopId, stripeSubscriptionId: subscription.id, status: subscription.status, currentPeriodEnd: periodEnd(subscription) },
      update: { stripeSubscriptionId: subscription.id, status: subscription.status, currentPeriodEnd: periodEnd(subscription) },
    });
    return;
  }
  await db.workshop.updateMany({
    where: { stripeCustomerId: customerId },
    data: {
      stripeSubscriptionId: subscription.id,
      subscriptionStatus: subscription.status,
      currentPeriodEnd: periodEnd(subscription),
    },
  });
}

export async function POST(request: Request) {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Webhook no configurado" }, { status: 500 });
  }
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Falta firma" }, { status: 400 });

  let event: Stripe.Event;
  try {
    // Se necesita el cuerpo crudo para validar la firma.
    event = getStripe().webhooks.constructEvent(await request.text(), signature, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return NextResponse.json({ error: "Firma inválida" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        if (session.mode !== "subscription" || !session.subscription) break;
        const subscriptionId =
          typeof session.subscription === "string" ? session.subscription : session.subscription.id;
        const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id;
        // Vincula el cliente al taller por si el guardado previo falló.
        if (session.client_reference_id && customerId) {
          await db.workshop.updateMany({
            where: { id: session.client_reference_id, stripeCustomerId: null },
            data: { stripeCustomerId: customerId },
          });
        }
        await syncSubscription(await getStripe().subscriptions.retrieve(subscriptionId));
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await syncSubscription(event.data.object);
        break;
      default:
        break;
    }
  } catch (error) {
    console.error("Error procesando webhook de Stripe", error);
    // 500 para que Stripe reintente.
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
