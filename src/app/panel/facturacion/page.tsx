import { redirect } from "next/navigation";

import { AuthShell } from "~/components/auth/auth-shell";
import { BillingActions } from "~/components/panel/billing-actions";
import { getWorkshopAccess } from "~/server/workshop";

const STATUS_LABEL: Record<string, string> = {
  incomplete: "Pendiente de pago",
  active: "Activa",
  trialing: "En prueba",
  past_due: "Pago pendiente",
  unpaid: "Sin pagar",
  canceled: "Cancelada",
  incomplete_expired: "Expirada",
  paused: "Pausada",
};

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ pago?: string }>;
}) {
  const { pago } = await searchParams;
  const access = await getWorkshopAccess();
  if (access.state === "anonymous") redirect("/login");
  if (access.state === "no-workshop") redirect("/registro");

  const active = access.state === "active";
  const confirming = pago === "exitoso";
  const { workshop } = access;

  return (
    <AuthShell
      kicker="FACTURACIÓN"
      title={active ? "Tu" : "Activa tu"}
      accent={active ? "suscripción" : "taller"}
      subtitle={
        active
          ? workshop.name
          : "Necesitas una suscripción activa para usar el panel. El pago se procesa con Stripe."
      }
    >
      <dl className="mb-6 space-y-3 border-b border-[#dfe4e9] pb-6 text-sm">
        <div className="flex justify-between">
          <dt className="text-[#707985]">Taller</dt>
          <dd className="font-medium">{workshop.name}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-[#707985]">Estado</dt>
          <dd className="font-medium">
            {STATUS_LABEL[workshop.subscriptionStatus] ?? workshop.subscriptionStatus}
          </dd>
        </div>
        {workshop.currentPeriodEnd && (
          <div className="flex justify-between">
            <dt className="text-[#707985]">Próxima renovación</dt>
            <dd className="font-medium">
              {new Intl.DateTimeFormat("es-MX", { dateStyle: "long" }).format(workshop.currentPeriodEnd)}
            </dd>
          </div>
        )}
        {workshop.subscriptionStatus === "past_due" && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
            No pudimos cobrar tu último pago. Actualiza tu tarjeta para evitar que se suspenda el acceso.
          </p>
        )}
        {pago === "cancelado" && !active && (
          <p className="rounded-lg border border-[#dfe4e9] bg-[#f8f9fa] px-3 py-2 text-[#5e6670]">
            El pago se canceló. Puedes intentarlo de nuevo cuando quieras.
          </p>
        )}
      </dl>
      <BillingActions active={active} confirming={confirming} />
    </AuthShell>
  );
}
