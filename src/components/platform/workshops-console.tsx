"use client";

import { Fragment, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Eye,
  Loader2,
  MessageSquare,
  TrendingUp,
  Users,
} from "lucide-react";

import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { StarRating } from "~/components/panel/star-rating";
import { cn } from "~/lib/utils";
import { formatCurrency, formatDate } from "~/lib/vehicle-status";
import { api, type RouterOutputs } from "~/trpc/react";

type WorkshopRow = RouterOutputs["platform"]["workshops"][number];

const SUBSCRIPTION: Record<string, { label: string; tone: string }> = {
  active: {
    label: "Activa",
    tone: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  trialing: { label: "Prueba", tone: "border-sky-200 bg-sky-50 text-sky-700" },
  past_due: {
    label: "Pago pendiente",
    tone: "border-amber-200 bg-amber-50 text-amber-800",
  },
  incomplete: {
    label: "Sin pagar",
    tone: "border-[#dfe4e9] bg-[#f8f9fa] text-[#5e6670]",
  },
  canceled: {
    label: "Cancelada",
    tone: "border-red-200 bg-red-50 text-red-700",
  },
  unpaid: { label: "Sin pagar", tone: "border-red-200 bg-red-50 text-red-700" },
};

const WHATSAPP: Record<string, string> = {
  NONE: "Número compartido",
  PENDING: "En proceso",
  ACTIVE: "Número propio",
};

export function WorkshopsConsole() {
  const overview = api.platform.overview.useQuery();
  const workshops = api.platform.workshops.useQuery();
  const top = api.platform.topVehicles.useQuery();
  const [open, setOpen] = useState<string | null>(null);
  const rows = workshops.data ?? [];

  return (
    <div className="space-y-10">
      <div className="border-b border-[#dfe4e9] pb-8">
        <p className="font-mono text-[11px] font-bold tracking-[0.11em] text-[#245ac1]">
          01 — PLATAFORMA
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.06em] md:text-5xl">
          Talleres registrados
        </h1>
        <p className="mt-2 text-sm text-[#5e6670]">
          Actividad, dinero y mensajes de cada cuenta
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile
          icon={<Building2 className="h-5 w-5" />}
          label="Talleres"
          value={overview.data?.workshops ?? "—"}
        />
        <Tile
          icon={<Users className="h-5 w-5" />}
          label="Con suscripción activa"
          value={overview.data?.paying ?? "—"}
        />
        <Tile
          icon={<TrendingUp className="h-5 w-5" />}
          label="Autos (entregados)"
          value={
            overview.data
              ? `${overview.data.vehicles} (${overview.data.delivered})`
              : "—"
          }
        />
        <Tile
          icon={<MessageSquare className="h-5 w-5" />}
          label="Mensajes (30 días)"
          value={
            overview.data
              ? `${overview.data.messages} (${overview.data.messages30})`
              : "—"
          }
        />
      </div>

      <section>
        {workshops.isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-[#245ac1]" />
          </div>
        ) : rows.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#cdd3da] bg-white py-12 text-center text-[#5e6670]">
            Aún no hay talleres registrados.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#dfe4e9] bg-white">
            <table className="w-full min-w-[1180px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#dfe4e9] font-mono text-[10px] uppercase tracking-[0.11em] text-[#707985]">
                  <Th>Taller</Th>
                  <Th>Suscripción</Th>
                  <Th right>Autos</Th>
                  <Th right>Entregados</Th>
                  <Th right>Facturado</Th>
                  <Th right>Utilidad</Th>
                  <Th right>Ticket prom.</Th>
                  <Th>Calif.</Th>
                  <Th right>Mensajes</Th>
                  <Th>Última actividad</Th>
                  <Th>{""}</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((w) => (
                  <Fragment key={w.id}>
                    <WorkshopTableRow
                      w={w}
                      expanded={open === w.id}
                      onToggle={() => setOpen(open === w.id ? null : w.id)}
                    />
                    {open === w.id && (
                      <tr className="border-b border-[#eef0f3] bg-[#f8f9fa]">
                        <td colSpan={11} className="px-5 py-4">
                          <WhatsappForm workshop={w} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-1 text-xl font-semibold tracking-[-0.03em]">
          Autos que mejor se mueven
        </h2>
        <p className="mb-4 text-sm text-[#5e6670]">
          Entregas de todos los talleres, por marca y modelo.
        </p>
        {top.data && top.data.length > 0 ? (
          <div className="overflow-x-auto rounded-2xl border border-[#dfe4e9] bg-white">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#dfe4e9] font-mono text-[10px] uppercase tracking-[0.11em] text-[#707985]">
                  <Th>Auto</Th>
                  <Th right>Entregas</Th>
                  <Th right>Ticket prom.</Th>
                  <Th right>Utilidad prom.</Th>
                  <Th>Calif.</Th>
                </tr>
              </thead>
              <tbody>
                {top.data.map((v) => (
                  <tr
                    key={`${v.make}-${v.model}`}
                    className="border-b border-[#eef0f3] last:border-0"
                  >
                    <td className="px-5 py-3 font-medium">
                      {v.make} {v.model}
                    </td>
                    <td className="px-5 py-3 text-right">{v.count}</td>
                    <td className="px-5 py-3 text-right">
                      {formatCurrency(v.averageTicket)}
                    </td>
                    <td className="px-5 py-3 text-right font-semibold text-emerald-600">
                      {formatCurrency(v.averageProfit)}
                    </td>
                    <td className="px-5 py-3">
                      <StarRating
                        value={
                          v.averageRating != null
                            ? Math.round(v.averageRating)
                            : null
                        }
                        size="sm"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-[#cdd3da] bg-white py-10 text-center text-sm text-[#5e6670]">
            Aparecerán cuando los talleres entreguen autos.
          </p>
        )}
      </section>
    </div>
  );
}

function WorkshopTableRow({
  w,
  expanded,
  onToggle,
}: {
  w: WorkshopRow;
  expanded: boolean;
  onToggle: () => void;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const status = w.billingExempt
    ? {
        label: "Cuenta admin",
        tone: "border-[#245ac1]/30 bg-[#245ac1]/10 text-[#245ac1]",
      }
    : (SUBSCRIPTION[w.subscriptionStatus] ?? {
        label: w.subscriptionStatus,
        tone: "border-[#dfe4e9] bg-[#f8f9fa] text-[#5e6670]",
      });

  const viewAs = async () => {
    setLoading(true);
    const res = await fetch("/api/admin/view-as", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workshopId: w.id }),
    });
    if (res.ok) router.push("/panel");
    else setLoading(false);
  };

  return (
    <tr
      className={cn(
        "border-b border-[#eef0f3] last:border-0",
        expanded && "bg-[#f8f9fa]",
      )}
    >
      <td className="px-5 py-3">
        <button onClick={onToggle} className="text-left">
          <span className="block font-semibold tracking-[-0.02em] hover:text-[#245ac1]">
            {w.name}
          </span>
          <span className="block text-xs text-[#707985]">
            {w.owner ? `${w.owner.name} · ${w.owner.email}` : "Sin dueño"}
          </span>
          <span className="block font-mono text-[10px] tracking-[0.08em] text-[#9aa3ad]">
            ALTA {formatDate(w.createdAt).toUpperCase()} ·{" "}
            {WHATSAPP[w.whatsappStatus]?.toUpperCase()}
          </span>
        </button>
      </td>
      <td className="px-5 py-3">
        <span
          className={cn(
            "inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium",
            status.tone,
          )}
        >
          {status.label}
        </span>
      </td>
      <td className="px-5 py-3 text-right">
        {w.vehicles}
        <span className="block text-[10px] text-[#707985]">
          {w.activeVehicles} activos
        </span>
      </td>
      <td className="px-5 py-3 text-right">{w.deliveredVehicles}</td>
      <td className="px-5 py-3 text-right">{formatCurrency(w.revenue)}</td>
      <td
        className={cn(
          "px-5 py-3 text-right font-semibold",
          w.profit >= 0 ? "text-emerald-600" : "text-red-600",
        )}
      >
        {formatCurrency(w.profit)}
      </td>
      <td className="px-5 py-3 text-right">
        {w.averageTicket != null ? formatCurrency(w.averageTicket) : "—"}
      </td>
      <td className="px-5 py-3">
        <StarRating
          value={w.averageRating != null ? Math.round(w.averageRating) : null}
          size="sm"
        />
      </td>
      <td className="px-5 py-3 text-right">
        {w.messages}
        <span className="block text-[10px] text-[#707985]">
          {w.messages30} en 30 d
          {w.messagesFailed > 0 ? ` · ${w.messagesFailed} fallidos` : ""}
        </span>
      </td>
      <td className="px-5 py-3 text-xs text-[#5e6670]">
        {w.lastActivity ? formatDate(w.lastActivity) : "—"}
      </td>
      <td className="px-5 py-3 text-right">
        <Button
          size="sm"
          variant="outline"
          disabled={loading}
          onClick={viewAs}
          className="rounded-full border-[#cdd3da] bg-white text-xs hover:border-[#245ac1] hover:bg-white hover:text-[#245ac1]"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Eye className="h-3.5 w-3.5" />
          )}{" "}
          Ver como
        </Button>
      </td>
    </tr>
  );
}

/** Onboarding asistido: se pega el ID del Sender Profile que el admin creó en sent.dm para el taller. */
function WhatsappForm({ workshop }: { workshop: WorkshopRow }) {
  const utils = api.useUtils();
  const [profileId, setProfileId] = useState(workshop.sentProfileId ?? "");
  const [phone, setPhone] = useState(workshop.whatsappPhone ?? "");
  const [status, setStatus] = useState(
    workshop.whatsappStatus as "NONE" | "PENDING" | "ACTIVE",
  );
  const [error, setError] = useState("");
  const [billing, setBilling] = useState<"ORGANIZATION" | "WORKSHOP">(
    "ORGANIZATION",
  );
  const createProfile = api.platform.createSentProfile.useMutation({
    onSuccess: async (data) => {
      setError("");
      setProfileId(data.profileId);
      setStatus("PENDING");
      await utils.platform.workshops.invalidate();
    },
    onError: (e) => setError(e.message),
  });
  const save = api.platform.setWhatsapp.useMutation({
    onSuccess: async () => {
      setError("");
      await utils.platform.workshops.invalidate();
    },
    onError: (e) => setError(e.message),
  });

  return (
    <div className="space-y-4">
      {!workshop.sentProfileId && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#dfe4e9] bg-white px-4 py-3">
          <div className="mr-auto">
            <p className="text-sm font-semibold">
              Este taller aún no tiene perfil en sent.dm
            </p>
            <p className="text-xs text-[#707985]">
              Se crea con tu clave de organización; el taller nunca ve sent.dm.
            </p>
          </div>
          <select
            value={billing}
            onChange={(e) => setBilling(e.target.value as typeof billing)}
            aria-label="Quién paga los mensajes"
            className="h-9 rounded-md border border-[#dfe4e9] bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#245ac1]"
          >
            <option value="ORGANIZATION">Los mensajes los pago yo</option>
            <option value="WORKSHOP">El taller carga su saldo</option>
          </select>
          <Button
            type="button"
            disabled={createProfile.isPending}
            onClick={() =>
              createProfile.mutate({ workshopId: workshop.id, billing })
            }
            className="rounded-full bg-[#1c252f] font-semibold text-white hover:bg-[#245ac1]"
          >
            {createProfile.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Crear perfil en sent.dm"
            )}
          </Button>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({
            workshopId: workshop.id,
            sentProfileId: profileId.trim() || null,
            whatsappStatus: status,
            whatsappPhone: phone.trim() || null,
          });
        }}
        className="grid items-end gap-3 md:grid-cols-[1.6fr_1fr_1fr_auto]"
      >
        <label className="block">
          <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.11em] text-[#5e6670]">
            Sender Profile ID (sent.dm)
          </span>
          <Input
            value={profileId}
            onChange={(e) => setProfileId(e.target.value)}
            placeholder="UUID del perfil del taller"
            className="border-[#dfe4e9] bg-white text-[#1a1a1a] focus-visible:ring-[#245ac1]"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.11em] text-[#5e6670]">
            Número (informativo)
          </span>
          <Input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+52 614…"
            className="border-[#dfe4e9] bg-white text-[#1a1a1a] focus-visible:ring-[#245ac1]"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.11em] text-[#5e6670]">
            Estado de WhatsApp
          </span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as typeof status)}
            className="flex h-9 w-full rounded-md border border-[#dfe4e9] bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#245ac1]"
          >
            <option value="NONE">Número compartido</option>
            <option value="PENDING">En proceso</option>
            <option value="ACTIVE">Número propio (activo)</option>
          </select>
        </label>
        <Button
          type="submit"
          disabled={save.isPending}
          className="rounded-full bg-[#1c252f] font-semibold text-white hover:bg-[#245ac1]"
        >
          {save.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            "Guardar"
          )}
        </Button>
        {error && (
          <p role="alert" className="text-sm text-red-600 md:col-span-4">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}

function Th({
  children,
  right,
}: {
  children: React.ReactNode;
  right?: boolean;
}) {
  return (
    <th className={cn("px-5 py-3 font-normal", right && "text-right")}>
      {children}
    </th>
  );
}

function Tile({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[#dfe4e9] bg-white p-5 shadow-[0_1px_0_rgba(26,26,26,0.03)]">
      <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#245ac1]/10 text-[#245ac1]">
        {icon}
      </div>
      <div className="text-2xl font-semibold tracking-[-0.04em] md:text-3xl">
        {value}
      </div>
      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.11em] text-[#707985]">
        {label}
      </p>
    </div>
  );
}
