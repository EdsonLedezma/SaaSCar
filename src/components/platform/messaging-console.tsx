"use client";

import { Loader2, MessageSquare } from "lucide-react";

import { api } from "~/trpc/react";

export function MessagingConsole() {
  const messaging = api.platform.messaging.useQuery();
  const workshops = api.platform.workshops.useQuery();

  if (messaging.isLoading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-[#245ac1]" />
      </div>
    );
  }

  const daily = messaging.data?.daily ?? [];
  const max = Math.max(1, ...daily.map((d) => d.count));
  const total30 = daily.reduce((s, d) => s + d.count, 0);
  const rows = messaging.data?.rows ?? [];
  const byId = new Map((workshops.data ?? []).map((w) => [w.id, w]));

  return (
    <div className="space-y-10">
      <div className="border-b border-[#dfe4e9] pb-8">
        <p className="font-mono text-[11px] font-bold tracking-[0.11em] text-[#245ac1]">02 — MENSAJERÍA</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.06em] md:text-5xl">Mensajes por taller</h1>
        <p className="mt-2 text-sm text-[#5e6670]">Consumo de WhatsApp vía sent.dm, atribuido a cada cuenta</p>
      </div>

      <section className="rounded-2xl border border-[#dfe4e9] bg-white p-6">
        <div className="mb-5 flex items-end justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-[-0.025em]">Últimos 30 días</h2>
            <p className="font-mono text-[10px] uppercase tracking-[0.11em] text-[#707985]">{total30} mensajes enviados</p>
          </div>
        </div>
        <div className="flex h-40 items-end gap-1" role="img" aria-label="Mensajes enviados por día">
          {daily.map((d) => (
            <div key={d.date} className="group relative flex h-full flex-1 items-end" title={`${d.date}: ${d.count}`}>
              <div
                className="w-full rounded-t bg-[#245ac1]/80 transition-colors group-hover:bg-[#245ac1]"
                style={{ height: `${Math.max(d.count ? 4 : 1, (d.count / max) * 100)}%`, minHeight: d.count ? 4 : 1 }}
              />
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between font-mono text-[10px] text-[#9aa3ad]">
          <span>{daily[0]?.date}</span>
          <span>{daily[daily.length - 1]?.date}</span>
        </div>
      </section>

      {rows.length === 0 || rows.every((r) => r.total === 0) ? (
        <div className="rounded-2xl border border-dashed border-[#cdd3da] bg-white py-16 text-center">
          <MessageSquare className="mx-auto mb-3 h-10 w-10 text-[#9aa3ad]" />
          <p className="text-[#5e6670]">Aún no hay mensajes enviados. Se contarán desde el primer envío por WhatsApp.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#dfe4e9] bg-white">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#dfe4e9] font-mono text-[10px] uppercase tracking-[0.11em] text-[#707985]">
                <th className="px-5 py-3 font-normal">Taller</th>
                <th className="px-5 py-3 text-right font-normal">Total</th>
                <th className="px-5 py-3 text-right font-normal">Reportes</th>
                <th className="px-5 py-3 text-right font-normal">Cotizaciones</th>
                <th className="px-5 py-3 text-right font-normal">Avisos</th>
                <th className="px-5 py-3 text-right font-normal">Número compartido</th>
                <th className="px-5 py-3 text-right font-normal">Número propio</th>
                <th className="px-5 py-3 text-right font-normal">Entregados</th>
                <th className="px-5 py-3 text-right font-normal">Fallidos</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const w = byId.get(r.workshopId);
                return (
                  <tr key={r.workshopId} className="border-b border-[#eef0f3] last:border-0">
                    <td className="px-5 py-3 font-semibold tracking-[-0.02em]">
                      {r.name}
                      {r.sandbox > 0 && (
                        <span className="ml-2 font-mono text-[10px] font-normal text-[#9aa3ad]">{r.sandbox} en sandbox</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right font-semibold">{r.total}</td>
                    <td className="px-5 py-3 text-right">{r.reports}</td>
                    <td className="px-5 py-3 text-right">{r.quotes}</td>
                    <td className="px-5 py-3 text-right">{r.statuses}</td>
                    <td className="px-5 py-3 text-right">{r.shared}</td>
                    <td className="px-5 py-3 text-right">{r.ownNumber}</td>
                    <td className="px-5 py-3 text-right text-emerald-600">{w?.messagesDelivered ?? 0}</td>
                    <td className="px-5 py-3 text-right text-red-600">{w?.messagesFailed ?? 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
