import { NextResponse } from "next/server";

import { env } from "~/env";
import { db } from "~/server/db";
import { appUrl, getStripe } from "~/server/stripe";
import { getWorkshopAccess, hasActiveSubscription } from "~/server/workshop";

export const runtime = "nodejs";

export async function POST() {
  const access = await getWorkshopAccess();
  if (access.state === "anonymous") return NextResponse.json({ error: "Inicia sesión" }, { status: 401 });
  if (access.state === "no-workshop") return NextResponse.json({ error: "Necesitas una cuenta de taller" }, { status: 403 });
  if (access.viewingAs) return NextResponse.json({ error: "Modo solo lectura" }, { status: 403 });
  if (!env.STRIPE_CATALOG_PRICE_ID) return NextResponse.json({ error: "El precio del catálogo aún no está configurado" }, { status: 503 });

  const existing = await db.catalogSubscription.findUnique({ where: { workshopId: access.workshop.id } });
  if (existing && hasActiveSubscription(existing.status)) {
    return NextResponse.json({ error: "El catálogo ya está activo" }, { status: 409 });
  }

  try {
    const stripe = getStripe();
    let customerId = (await db.workshop.findUniqueOrThrow({
      where: { id: access.workshop.id }, select: { stripeCustomerId: true },
    })).stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: access.user.email,
        name: access.workshop.name,
        metadata: { workshopId: access.workshop.id },
      });
      customerId = customer.id;
      // Un Checkout concurrente puede haber creado ya el cliente; usamos el ganador.
      const updated = await db.workshop.updateMany({
        where: { id: access.workshop.id, stripeCustomerId: null },
        data: { stripeCustomerId: customerId },
      });
      if (!updated.count) {
        customerId = (await db.workshop.findUniqueOrThrow({
          where: { id: access.workshop.id }, select: { stripeCustomerId: true },
        })).stripeCustomerId;
      }
    }
    if (!customerId) throw new Error("No se pudo asociar el cliente de Stripe");

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: access.workshop.id,
      line_items: [{ price: env.STRIPE_CATALOG_PRICE_ID, quantity: 1 }],
      allow_promotion_codes: true,
      metadata: { product: "catalog", workshopId: access.workshop.id },
      subscription_data: { metadata: { product: "catalog", workshopId: access.workshop.id } },
      success_url: `${appUrl()}/catalogo?pago=exitoso`,
      cancel_url: `${appUrl()}/catalogo?pago=cancelado`,
    });
    if (!session.url) throw new Error("Stripe no devolvió URL de pago");
    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("Error creando checkout del catálogo", error);
    return NextResponse.json({ error: "No se pudo iniciar el pago" }, { status: 500 });
  }
}
