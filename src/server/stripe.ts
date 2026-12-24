import "server-only";

import Stripe from "stripe";
import { env } from "~/env";

let client: Stripe | undefined;

export function getStripe(): Stripe {
  if (!env.STRIPE_SECRET_KEY) {
    throw new Error("Falta configurar STRIPE_SECRET_KEY");
  }
  client ??= new Stripe(env.STRIPE_SECRET_KEY);
  return client;
}

/** Origen público de la app, sin diagonal final. */
export function appUrl(): string {
  const raw = env.PUBLIC_APP_URL ?? env.NEXTAUTH_URL;
  const withProtocol = raw.startsWith("http") ? raw : `https://${raw}`;
  return withProtocol.replace(/\/$/, "");
}

/**
 * Crea (o reutiliza) el cliente de Stripe del taller y abre un Checkout de suscripción.
 * Devuelve la URL a la que hay que redirigir al dueño.
 */
export async function createCheckoutUrl(workshop: {
  id: string;
  name: string;
  stripeCustomerId: string | null;
}, email: string, saveCustomerId: (customerId: string) => Promise<void>): Promise<string> {
  if (!env.STRIPE_PRICE_ID) throw new Error("Falta configurar STRIPE_PRICE_ID");
  const stripe = getStripe();

  let customerId = workshop.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email,
      name: workshop.name,
      metadata: { workshopId: workshop.id },
    });
    customerId = customer.id;
    await saveCustomerId(customerId);
  }

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    client_reference_id: workshop.id,
    line_items: [{ price: env.STRIPE_PRICE_ID, quantity: 1 }],
    allow_promotion_codes: true,
    subscription_data: { metadata: { workshopId: workshop.id } },
    success_url: `${appUrl()}/panel/facturacion?pago=exitoso`,
    cancel_url: `${appUrl()}/panel/facturacion?pago=cancelado`,
  });
  if (!session.url) throw new Error("Stripe no devolvió la URL de pago");
  return session.url;
}
