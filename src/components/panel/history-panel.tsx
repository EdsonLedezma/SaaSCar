"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, History, Loader2, Search, TrendingUp } from "lucide-react";

import { Input } from "~/components/ui/input";
import { StarRating } from "~/components/panel/star-rating";
import { formatCurrency, formatDate } from "~/lib/vehicle-status";
import { cn } from "~/lib/utils";
import { api } from "~/trpc/react";

export function HistoryPanel() {
  const [search, setSearch] = useState("");
  const term = search.trim() || undefined;
  const history = api.admin.history.useQuery({ search: term });
  const stats = api.admin.stats.useQuery();
  const rows = history.data ?? [];

  return (
    <div>
      <div className="mb-10 border-b border-[#dfe4e9] pb-8">
        <p className="font-mono text-[11px] font-bold tracking-[0.11em] text-[#245ac1]">02 — HISTORIAL</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.06em] md:text-5xl">Autos entregados</h1>
        <p className="mt-2 text-sm text-[#5e6670]">Lo que se reparó, lo que se ganó y lo que opinó cada cliente</p>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile label="Autos entregados" value={stats.data?.deliveredVehicles ?? "—"} />
        <Tile label="Facturado" value={stats.data ? formatCurrency(stats.data.revenue) : "—"} />
        <Tile
          label="Utilidad total"
          value={stats.data ? formatCurrency(stats.data.profit) : "—"}
          tone={stats.data && stats.data.profit < 0 ? "bad" : "good"}
        />
        <Tile
          label="Calificación promedio"
          value={
            stats.data?.averageRating != null ? (
              <span className="inline-flex items-center gap-2">
                {stats.data.averageRating.toFixed(1)}
                <StarRating value={Math.round(stats.data.averageRating)} size="sm" />
              </span>
            ) : (
              "—"
            )
          }
        />
      </div>

      <div className="relative mb-6 w-full sm:w-96">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#707985]" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por auto, placa, cliente o reparación..."
          className="border-[#dfe4e9] bg-white pl-9 text-[#1a1a1a] placeholder:text-[#9aa3ad] focus-visible:ring-[#245ac1]"
        />
      </div>

      {history.isLoading ? (
        <div className="flex justify-center py-24">
          <Loader2 className="h-6 w-6 animate-spin text-[#245ac1]" />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#cdd3da] bg-white py-16 text-center">
          <History className="mx-auto mb-3 h-10 w-10 text-[#9aa3ad]" />
          <p className="text-[#5e6670]">
            {term ? "Sin resultados para tu búsqueda." : "Cuando entregues un auto aparecerá aquí con su utilidad."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((v) => (
            <Link
              key={v.id}
              href={`/panel/autos/${v.id}`}
              className="group grid gap-4 rounded-2xl border border-[#dfe4e9] bg-white p-5 transition-all hover:border-[#245ac1]/40 hover:shadow-[0_12px_30px_-18px_rgba(36,90,193,0.35)] lg:grid-cols-[1.2fr_1.6fr_auto_auto] lg:items-center"
            >
              <div className="min-w-0">
                <h3 className="truncate text-lg font-semibold tracking-[-0.025em]">
                  {v.make} {v.model} {v.year ?? ""}
                </h3>
                <p className="mt-1 truncate text-xs text-[#5e6670]">
                  {[v.ownerName, v.plate].filter(Boolean).join(" · ") || "Sin datos del cliente"}
                </p>
                <p className="mt-1 font-mono text-[10px] tracking-[0.08em] text-[#707985]">
                  ENTREGADO {v.deliveredAt ? formatDate(v.deliveredAt) : "—"}
                </p>
              </div>

              <div className="min-w-0">
                <p className="line-clamp-2 text-sm text-[#2b333b]">
                  {v.workPerformed ?? v.workRequested ?? "Sin resumen de reparación"}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <StarRating value={v.customerRating} size="sm" />
                  {v.customerFeedback && (
                    <span className="truncate text-xs italic text-[#707985]">“{v.customerFeedback}”</span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 text-right lg:gap-6">
                <Money label="Cobrado" value={v.revenue} />
                <Money label="Piezas" value={v.cost} />
                <Money label="Utilidad" value={v.profit} strong />
              </div>

              <ChevronRight className="hidden h-5 w-5 text-[#cdd3da] transition-transform group-hover:translate-x-1 group-hover:text-[#245ac1] lg:block" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function Money({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div>
      <p className="font-mono text-[10px] uppercase tracking-[0.11em] text-[#707985]">{label}</p>
      <p
        className={cn(
          "mt-1 text-sm",
          strong ? (value >= 0 ? "font-bold text-emerald-600" : "font-bold text-red-600") : "font-medium text-[#1a1a1a]",
        )}
      >
        {formatCurrency(value)}
      </p>
    </div>
  );
}

function Tile({ label, value, tone }: { label: string; value: React.ReactNode; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-2xl border border-[#dfe4e9] bg-white p-5 shadow-[0_1px_0_rgba(26,26,26,0.03)]">
      <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#245ac1]/10 text-[#245ac1]">
        <TrendingUp className="h-5 w-5" />
      </div>
      <div
        className={cn(
          "text-2xl font-semibold tracking-[-0.04em] md:text-3xl",
          tone === "good" && "text-emerald-600",
          tone === "bad" && "text-red-600",
        )}
      >
        {value}
      </div>
      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.11em] text-[#707985]">{label}</p>
    </div>
  );
}
