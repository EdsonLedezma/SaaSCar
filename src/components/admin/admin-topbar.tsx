"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "next-auth/react";
import { LogOut, Loader2 } from "lucide-react";
import { cn } from "~/lib/utils";

const NAV = [
  { href: "/panel", label: "Tablero", match: (p: string) => p === "/panel" || p.startsWith("/panel/autos") },
  { href: "/panel/historial", label: "Historial", match: (p: string) => p.startsWith("/panel/historial") },
  { href: "/panel/inventario", label: "Inventario", match: (p: string) => p.startsWith("/panel/inventario") },
  { href: "/catalogo", label: "Catálogo técnico", match: (p: string) => p.startsWith("/catalogo") },
  { href: "/panel/facturacion", label: "Suscripción", match: (p: string) => p.startsWith("/panel/facturacion") },
];

export function AdminTopbar({
  workshopName,
  userName,
  isAdmin = false,
}: {
  workshopName: string;
  userName: string;
  isAdmin?: boolean;
}) {
  const pathname = usePathname();
  const [loading, setLoading] = useState(false);

  const logout = async () => {
    setLoading(true);
    await signOut({ callbackUrl: "/login" });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#dfe4e9] bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] w-full max-w-[1500px] items-center px-5 md:px-8">
        <Link href="/panel" className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center border border-[#747f8b] pr-1 text-[24px] font-extrabold leading-none tracking-[-0.1em]">
            B<span className="text-[#245ac1]">.</span>
          </span>
          <span className="max-w-[180px] truncate text-[10px] font-extrabold uppercase leading-[1.3] tracking-[0.11em]">
            {workshopName}
            <span className="block font-mono font-normal text-[#707985] normal-case tracking-normal">{userName}</span>
          </span>
        </Link>

        <nav className="ml-10 hidden items-center gap-8 md:flex">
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
        </nav>

        {isAdmin && (
          <Link href="/admin" className="ml-auto mr-4 text-xs font-semibold text-[#245ac1] hover:underline">
            Consola admin
          </Link>
        )}

        <button
          onClick={logout}
          disabled={loading}
          className={cn(
            "inline-flex items-center gap-2 rounded-full border border-[#cdd3da] bg-white px-4 py-2 text-xs font-semibold text-[#3d4650] transition-colors hover:border-[#245ac1] hover:text-[#245ac1] disabled:opacity-50",
            !isAdmin && "ml-auto",
          )}
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
          Salir
        </button>
      </div>

      {/* Navegación móvil */}
      <nav className="flex gap-6 overflow-x-auto border-t border-[#dfe4e9] px-5 md:hidden">
        {NAV.map((item) => {
          const active = item.match(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "whitespace-nowrap border-b py-3 text-xs font-semibold",
                active ? "border-[#245ac1] text-[#245ac1]" : "border-transparent text-[#3d4650]",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
