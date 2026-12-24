"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSession, signIn } from "next-auth/react";
import { Loader2, Mail } from "lucide-react";

import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { AuthShell, authError, authInput, authLabel } from "~/components/auth/auth-shell";
import { PasswordInput } from "~/components/auth/password-input";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await signIn("credentials", { email, password, redirect: false });
      if (res?.ok && !res.error) {
        const session = await getSession();
        router.replace(session?.user.role === "ADMIN" ? "/admin" : "/panel");
        router.refresh();
      } else {
        setError("Correo o contraseña incorrectos");
      }
    } catch {
      setError("Error de conexión. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      kicker="ACCESO"
      title="Entra a tu"
      accent="taller"
      subtitle="Administra tus autos, piezas y utilidades"
      footer={
        <>
          ¿Aún no tienes cuenta?{" "}
          <Link href="/registro" className="font-semibold text-[#245ac1] hover:underline">
            Crea tu taller
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={authLabel}>Correo</label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#707985]" />
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@taller.com"
              autoComplete="email"
              className={`${authInput} pl-9`}
              required
            />
          </div>
        </div>

        <div>
          <label className={authLabel}>Contraseña</label>
          <PasswordInput value={password} onChange={setPassword} autoComplete="current-password" />
        </div>

        {error && <p role="alert" className={authError}>{error}</p>}

        <Button
          type="submit"
          disabled={loading}
          className="h-11 w-full rounded-full bg-[#1c252f] font-semibold text-white hover:bg-[#245ac1]"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Entrar"}
        </Button>
      </form>
    </AuthShell>
  );
}
