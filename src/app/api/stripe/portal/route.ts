import { NextResponse } from "next/server";

import { db } from "~/server/db";
import { appUrl, getStripe } from "~/server/stripe";
import { getWorkshopAccess } from "~/server/workshop";

export const runtime = "nodejs";

/** Portal de facturación de Stripe: cambiar tarjeta, ver facturas o cancelar. */
export async function POST() {
  const access = await getWorkshopAccess();
  if (access.state !== "active" && access.state !== "unpaid") {
    return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }

  const workshop = await db.workshop.findUnique({
    where: { id: access.workshop.id },
    select: { stripeCustomerId: true },
  });
  if (!workshop?.stripeCustomerId) {
    return NextResponse.json({ ok: false, error: "Aún no tienes una suscripción" }, { status: 400 });
  }

  try {
    const session = await getStripe().billingPortal.sessions.create({
      customer: workshop.stripeCustomerId,
      return_url: `${appUrl()}/panel/facturacion`,
    });
    return NextResponse.json({ ok: true, url: session.url });
  } catch (error) {
    console.error("Error abriendo portal de Stripe", error);
    return NextResponse.json({ ok: false, error: "No se pudo abrir el portal de facturación" }, { status: 500 });
  }
}
