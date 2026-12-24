"use client";

import { useState } from "react";
import { api } from "~/trpc/react";

type Notification = { id: string; kind: string; recipient: string; status: string; error: string | null; createdAt: Date };

export function CustomerDocuments({ vehicleId, phone, notifications }: { vehicleId: string; phone: string | null; notifications: Notification[] }) {
  const utils = api.useUtils();
  const [kind, setKind] = useState<"REPORT" | "QUOTE" | "STATUS">("REPORT");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const send = api.admin.sendCustomerDocument.useMutation({
    onSuccess: async () => { setError(""); setConsent(false); await utils.admin.getVehicle.invalidate({ id: vehicleId }); },
    onError: (e) => setError(e.message),
  });
  const retry = api.admin.retryCustomerDocument.useMutation({
    onSuccess: async () => { setError(""); await utils.admin.getVehicle.invalidate({ id: vehicleId }); },
    onError: (e) => setError(e.message),
  });
  return <section className="rounded-2xl border border-[#dfe4e9] bg-white p-5">
    <h3 className="font-semibold text-[#1a1a1a]">Documentos y WhatsApp</h3>
    <p className="mt-1 text-sm text-[#5e6670]">Genera un PDF y envía un enlace seguro mediante una plantilla de sent.dm.</p>
    <div className="mt-4 flex flex-wrap gap-2"><select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className="rounded-lg border border-[#dfe4e9] bg-white px-3 py-2 text-sm text-[#1a1a1a]"><option value="REPORT">Reporte</option><option value="QUOTE">Cotización</option><option value="STATUS">Aviso de estado</option></select><a href={`/api/admin/vehicles/${vehicleId}/pdf?kind=${kind}`} target="_blank" rel="noreferrer" className="rounded-lg border border-[#cdd3da] px-3 py-2 text-sm text-[#1a1a1a]">Vista previa PDF</a><button disabled={!phone || !consent || send.isPending} onClick={() => send.mutate({ vehicleId, kind, consentConfirmed: true })} className="rounded-lg bg-[#1c252f] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{send.isPending ? "Enviando…" : "Enviar por WhatsApp"}</button></div>
    {!phone && <p className="mt-2 text-sm text-amber-700">Agrega el teléfono del cliente para enviar.</p>}
    <label className="mt-3 flex items-start gap-2 text-xs text-[#5e6670]"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> Confirmo que este cliente aceptó recibir mensajes del taller por WhatsApp.</label>
    {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    {!!notifications.length && <div className="mt-4 space-y-2 border-t border-[#dfe4e9] pt-3">{notifications.map((n) => <div key={n.id} className="flex flex-wrap items-center gap-2 text-xs text-[#5e6670]"><span>{new Date(n.createdAt).toLocaleString("es-MX")}</span><span>{n.kind} · {n.status}</span><span>{n.recipient}</span><a href={`/api/reports/${n.id}`} target="_blank" rel="noreferrer" className="text-[#245ac1] underline">Ver PDF</a>{n.status === "FAILED" && <button onClick={() => retry.mutate({ id: n.id })} disabled={retry.isPending} className="text-[#245ac1] underline">Reintentar</button>}{n.error && <span className="text-red-600">{n.error}</span>}</div>)}</div>}
  </section>;
}
