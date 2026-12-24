"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Check, Loader2 } from "lucide-react";

import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { AuthShell, authError, authInput, authLabel } from "~/components/auth/auth-shell";
import { PasswordInput } from "~/components/auth/password-input";

const BENEFITS = [
  "Tablero kanban de todos tus autos",
  "Piezas por llegar y costo invertido por auto",
  "Histórico con utilidad y opinión del cliente",
  "Inventario, cotizaciones y avisos por WhatsApp",
];

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", workshopName: "", phone: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, phone: form.phone || undefined }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        setError(data.error ?? "No se pudo crear la cuenta");
        return;
      }

      const login = await signIn("credentials", { email: form.email, password: form.password, redirect: false });
      if (!login?.ok) {
        router.replace("/login");
        return;
      }

      // El catálogo tiene una suscripción propia; el registro del taller no la cobra.
      if (new URLSearchParams(window.location.search).get("producto") === "catalogo") {
        router.replace("/catalogo");
        return;
      }

      // La cuenta existe pero el panel se desbloquea al pagar: pasamos directo a Stripe.
      const checkout = await fetch("/api/stripe/checkout", { method: "POST" });
      const payment = (await checkout.json()) as { ok: boolean; url?: string; error?: string };
      if (payment.ok && payment.url) {
        window.location.href = payment.url;
        return;
      }
      router.replace("/panel/facturacion");
    } catch {
      setError("Error de conexión. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      wide
      kicker="NUEVO TALLER"
      title="Crea tu"
      accent="cuenta"
      subtitle="Después te llevaremos a Stripe para activar tu suscripción"
      footer={
        <>
          ¿Ya tienes cuenta?{" "}
          <Link href="/login" className="font-semibold text-[#245ac1] hover:underline">
            Inicia sesión
          </Link>
        </>
      }
    >
      <ul className="mb-6 grid gap-2 border-b border-[#dfe4e9] pb-6 sm:grid-cols-2">
        {BENEFITS.map((b) => (
          <li key={b} className="flex items-start gap-2 text-sm text-[#3d4650]">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#245ac1]" />
            {b}
          </li>
        ))}
      </ul>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={authLabel}>Tu nombre</label>
            <Input value={form.name} onChange={set("name")} autoComplete="name" className={authInput} required />
          </div>
          <div>
            <label className={authLabel}>Nombre del taller</label>
            <Input value={form.workshopName} onChange={set("workshopName")} className={authInput} required />
          </div>
          <div>
            <label className={authLabel}>Correo</label>
            <Input type="email" value={form.email} onChange={set("email")} autoComplete="email" className={authInput} required />
          </div>
          <div>
            <label className={authLabel}>Teléfono (opcional)</label>
            <Input type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" className={authInput} />
          </div>
        </div>

        <div>
          <label className={authLabel}>Contraseña (mínimo 8 caracteres)</label>
          <PasswordInput
            value={form.password}
            onChange={(password) => setForm((f) => ({ ...f, password }))}
            autoComplete="new-password"
            minLength={8}
          />
        </div>

        {error && <p role="alert" className={authError}>{error}</p>}

        <Button
          type="submit"
          disabled={loading}
          className="h-11 w-full rounded-full bg-[#1c252f] font-semibold text-white hover:bg-[#245ac1]"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Crear cuenta y continuar al pago"}
        </Button>
        <p className="text-center text-xs text-[#707985]">Pago seguro con Stripe. Cancela cuando quieras.</p>
      </form>
    </AuthShell>
  );
}
