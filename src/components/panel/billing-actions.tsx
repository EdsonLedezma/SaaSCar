"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { Loader2 } from "lucide-react";

import { Button } from "~/components/ui/button";
import { authError } from "~/components/auth/auth-shell";

async function redirectTo(endpoint: string): Promise<string> {
  const res = await fetch(endpoint, { method: "POST" });
  const data = (await res.json()) as { ok: boolean; url?: string; error?: string };
  if (!data.ok || !data.url) throw new Error(data.error ?? "No se pudo continuar");
  return data.url;
}

export function BillingActions({ active, confirming }: { active: boolean; confirming: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Tras pagar, Stripe avisa por webhook: refrescamos hasta que la suscripción quede activa.
  useEffect(() => {
    if (!confirming || active) return;
    const timer = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(timer);
  }, [confirming, active, router]);

  useEffect(() => {
    if (active && confirming) router.replace("/panel");
  }, [active, confirming, router]);

  const go = async (endpoint: string) => {
    setError("");
    setLoading(true);
    try {
      window.location.href = await redirectTo(endpoint);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo continuar");
      setLoading(false);
    }
  };

  if (confirming && !active) {
    return (
      <div className="flex items-center justify-center gap-3 text-sm text-[#5e6670]">
        <Loader2 className="h-4 w-4 animate-spin text-[#245ac1]" />
        Confirmando tu pago con Stripe…
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && <p role="alert" className={authError}>{error}</p>}
      {active ? (
        <>
          <Button
            onClick={() => go("/api/stripe/portal")}
            disabled={loading}
            className="h-11 w-full rounded-full bg-[#1c252f] font-semibold text-white hover:bg-[#245ac1]"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Administrar suscripción y facturas"}
          </Button>
          <Button
            variant="outline"
            onClick={() => router.push("/panel")}
            className="h-11 w-full rounded-full border-[#cdd3da] bg-white text-[#1a1a1a] hover:border-[#245ac1] hover:bg-white hover:text-[#245ac1]"
          >
            Volver al panel
          </Button>
        </>
      ) : (
        <Button
          onClick={() => go("/api/stripe/checkout")}
          disabled={loading}
          className="h-11 w-full rounded-full bg-[#1c252f] font-semibold text-white hover:bg-[#245ac1]"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Pagar y activar mi taller"}
        </Button>
      )}
      <button
        type="button"
        onClick={() => signOut({ callbackUrl: "/login" })}
        className="block w-full pt-1 text-center text-xs text-[#707985] hover:text-[#245ac1]"
      >
        Cerrar sesión
      </button>
    </div>
  );
}
