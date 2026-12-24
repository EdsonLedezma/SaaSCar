"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Loader2 } from "lucide-react";

/** Aviso fijo cuando un administrador inspecciona el taller de otra cuenta (solo lectura). */
export function ViewAsBanner({ workshopName }: { workshopName: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const exit = async () => {
    setLoading(true);
    await fetch("/api/admin/view-as", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workshopId: null }),
    });
    router.push("/admin");
    router.refresh();
  };

  return (
    <div className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-3 bg-[#245ac1] px-4 py-2 text-xs font-medium text-white">
      <span className="inline-flex items-center gap-2">
        <Eye className="h-3.5 w-3.5" /> Viendo el taller <strong>{workshopName}</strong> como administrador · solo lectura
      </span>
      <button
        onClick={exit}
        disabled={loading}
        className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 font-semibold text-[#245ac1] transition-colors hover:bg-[#f1f3f6] disabled:opacity-60"
      >
        {loading && <Loader2 className="h-3 w-3 animate-spin" />} Salir de esta vista
      </button>
    </div>
  );
}
