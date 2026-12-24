import { NextResponse } from "next/server";

import { db } from "~/server/db";
import { createCheckoutUrl } from "~/server/stripe";
import { getWorkshopAccess } from "~/server/workshop";

export const runtime = "nodejs";

/** Abre el Checkout de Stripe para que el dueño pague la suscripción de su taller. */
export async function POST() {
  const access = await getWorkshopAccess();
  if (access.state === "anonymous") {
    return NextResponse.json({ ok: false, error: "Inicia sesión" }, { status: 401 });
  }
  if (access.state === "no-workshop") {
    return NextResponse.json({ ok: false, error: "Tu cuenta no tiene un taller" }, { status: 400 });
  }
  if (access.state === "active") {
    return NextResponse.json({ ok: false, error: "Tu suscripción ya está activa" }, { status: 400 });
  }

  try {
    const workshop = await db.workshop.findUniqueOrThrow({
      where: { id: access.workshop.id },
      select: { id: true, name: true, stripeCustomerId: true },
    });
    const url = await createCheckoutUrl(workshop, access.user.email, async (customerId) => {
      await db.workshop.update({ where: { id: workshop.id }, data: { stripeCustomerId: customerId } });
    });
    return NextResponse.json({ ok: true, url });
  } catch (error) {
    console.error("Error creando checkout", error);
    const message =
      error instanceof Error && error.message.startsWith("Falta configurar")
        ? error.message
        : "No se pudo iniciar el pago. Intenta de nuevo.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
