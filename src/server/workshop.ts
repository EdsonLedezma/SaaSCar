import "server-only";

import { cookies } from "next/headers";

import { db } from "~/server/db";
import { getServerAuthSession } from "~/server/auth";

/** Estados de Stripe que dan acceso al panel. `past_due` conserva acceso mientras Stripe reintenta el cobro. */
const ACCESS_STATUSES = new Set(["active", "trialing", "past_due"]);

/** Cookie con el taller que un admin está inspeccionando. Solo se respeta si la sesión es de un ADMIN. */
export const VIEW_AS_COOKIE = "ae_view_as";

export function hasActiveSubscription(status: string): boolean {
  return ACCESS_STATUSES.has(status);
}

interface WorkshopSummary {
  id: string;
  name: string;
  subscriptionStatus: string;
  currentPeriodEnd: Date | null;
  billingExempt: boolean;
  sentProfileId: string | null;
  whatsappStatus: string;
}

export type WorkshopAccess =
  | { state: "anonymous" }
  | { state: "no-workshop"; userId: string; isAdmin: boolean }
  | {
      state: "unpaid" | "active";
      userId: string;
      isAdmin: boolean;
      workshop: WorkshopSummary;
      user: { name: string; email: string };
      /** Presente cuando un admin ve el taller de otra persona: el panel es de solo lectura. */
      viewingAs: { workshopName: string } | null;
    };

const workshopSelect = {
  id: true,
  name: true,
  subscriptionStatus: true,
  currentPeriodEnd: true,
  billingExempt: true,
  sentProfileId: true,
  whatsappStatus: true,
} as const;

/** Resuelve usuario, taller y estado de suscripción a partir de la sesión actual. */
export async function getWorkshopAccess(): Promise<WorkshopAccess> {
  const session = await getServerAuthSession();
  const userId = session?.user?.id;
  if (!userId) return { state: "anonymous" };

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { name: true, email: true, role: true, workshop: { select: workshopSelect } },
  });
  if (!user) return { state: "anonymous" };
  const isAdmin = user.role === "ADMIN";

  // Un admin puede inspeccionar cualquier taller (solo lectura).
  if (isAdmin) {
    const viewAsId = (await cookies()).get(VIEW_AS_COOKIE)?.value;
    if (viewAsId) {
      const target = await db.workshop.findUnique({ where: { id: viewAsId }, select: workshopSelect });
      if (target) {
        return {
          state: "active",
          userId,
          isAdmin,
          workshop: target,
          user: { name: user.name, email: user.email },
          viewingAs: { workshopName: target.name },
        };
      }
    }
  }

  if (!user.workshop) return { state: "no-workshop", userId, isAdmin };

  const paid = user.workshop.billingExempt || hasActiveSubscription(user.workshop.subscriptionStatus);
  return {
    state: paid ? "active" : "unpaid",
    userId,
    isAdmin,
    workshop: user.workshop,
    user: { name: user.name, email: user.email },
    viewingAs: null,
  };
}

/** Devuelve el id del admin autenticado o `null` si la sesión no es de un ADMIN. */
export async function getAdminUserId(): Promise<string | null> {
  const session = await getServerAuthSession();
  const userId = session?.user?.id;
  if (!userId) return null;
  const user = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
  return user?.role === "ADMIN" ? userId : null;
}
