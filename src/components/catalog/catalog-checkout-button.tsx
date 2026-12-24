"use client";

import { useState } from "react";

export function CatalogCheckoutButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/stripe/catalogo/checkout", { method: "POST" });
      const result = await response.json() as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error ?? "No se pudo iniciar el pago");
      window.location.assign(result.url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Error de conexión");
      setBusy(false);
    }
  }

  return <div>
    <button type="button" disabled={busy} onClick={start} className="rounded-lg bg-[#141b26] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
      {busy ? "Abriendo pago…" : "Activar catálogo por separado"}
    </button>
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
  </div>;
}
