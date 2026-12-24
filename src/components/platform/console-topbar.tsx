"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "next-auth/react";
import { Loader2, LogOut } from "lucide-react";

import { cn } from "~/lib/utils";

const NAV = [
  { href: "/admin", label: "Talleres", match: (p: string) => p === "/admin" },
  { href: "/admin/mensajes", label: "Mensajería", match: (p: string) => p.startsWith("/admin/mensajes") },
  { href: "/admin/catalogo", label: "Base de vehículos", match: (p: string) => p.startsWith("/admin/catalogo") },
];

export function ConsoleTopbar() {
  const pathname = usePathname();
  const [loading, setLoading] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#dfe4e9] bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] w-full max-w-[1500px] items-center px-5 md:px-8">
        <Link href="/admin" className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center border border-[#747f8b] pr-1 text-[24px] font-extrabold leading-none tracking-[-0.1em]">
            B<span className="text-[#245ac1]">.</span>
          </span>
          <span className="text-[10px] font-extrabold uppercase leading-[1.3] tracking-[0.11em]">
            Consola
            <span className="block font-mono font-normal normal-case tracking-normal text-[#245ac1]">administrador</span>
          </span>
        </Link>

        <nav className="ml-10 flex items-center gap-8">
          {NAV.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative py-6 text-xs font-semibold transition-colors hover:text-[#245ac1]",
                  active ? "text-[#245ac1]" : "text-[#3d4650]",
                )}
              >
                {item.label}
                {active && <span className="absolute inset-x-0 bottom-0 h-px bg-[#245ac1]" />}
              </Link>
            );
          })}
          <Link href="/panel" className="text-xs font-semibold text-[#3d4650] transition-colors hover:text-[#245ac1]">
            Mi taller (pruebas)
          </Link>
        </nav>

        <button
          onClick={() => {
            setLoading(true);
            void signOut({ callbackUrl: "/login" });
          }}
          disabled={loading}
          className="ml-auto inline-flex items-center gap-2 rounded-full border border-[#cdd3da] bg-white px-4 py-2 text-xs font-semibold text-[#3d4650] transition-colors hover:border-[#245ac1] hover:text-[#245ac1] disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
          Salir
        </button>
      </div>
    </header>
  );
}
