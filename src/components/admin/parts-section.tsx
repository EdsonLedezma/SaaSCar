"use client";

import { useState } from "react";
import { Plus, Trash2, Package, Loader2, PackageCheck, PackageSearch } from "lucide-react";
import { Input } from "~/components/ui/input";
import { Button } from "~/components/ui/button";
import { formatCurrency, formatDate } from "~/lib/vehicle-status";
import { partsCost } from "~/lib/vehicle-finance";
import { api } from "~/trpc/react";

interface Part {
  id: string;
  name: string;
  partNumber: string | null;
  supplier: string | null;
  quantity: number;
  unitCost: number;
  unitPrice: number | null;
  status: "ORDERED" | "RECEIVED";
  expectedAt: Date | null;
}

const inputClass =
  "border-[#dfe4e9] bg-white text-[#1a1a1a] placeholder:text-[#9aa3ad] focus-visible:ring-[#245ac1]";

export function PartsSection({ vehicleId, parts }: { vehicleId: string; parts: Part[] }) {
  const utils = api.useUtils();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", partNumber: "", supplier: "", quantity: "1", unitCost: "", unitPrice: "", expectedAt: "" });
  const [pending, setPending] = useState(false);
  const [inventoryItemId, setInventoryItemId] = useState("");
  const inventory = api.admin.listInventory.useQuery();
  const [error, setError] = useState("");

  const invalidate = async () => {
    await Promise.all([
      utils.admin.getVehicle.invalidate({ id: vehicleId }),
      utils.admin.stats.invalidate(),
      utils.admin.board.invalidate(),
      utils.admin.listInventory.invalidate(),
    ]);
  };

  const addPart = api.admin.addPart.useMutation({
    onSuccess: async () => {
      setForm({ name: "", partNumber: "", supplier: "", quantity: "1", unitCost: "", unitPrice: "", expectedAt: "" });
      setPending(false);
      setOpen(false);
      setInventoryItemId(""); setError("");
      await invalidate();
    },
    onError: (e) => setError(e.message),
  });
  const deletePart = api.admin.deletePart.useMutation({ onSuccess: invalidate, onError: (e) => setError(e.message) });
  const markReceived = api.admin.updatePart.useMutation({ onSuccess: invalidate, onError: (e) => setError(e.message) });

  const total = parts.reduce((s, p) => s + (p.unitPrice ?? p.unitCost) * p.quantity, 0);
  const invested = partsCost(parts);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() && !inventoryItemId) return;
    addPart.mutate({
      vehicleId,
      inventoryItemId: inventoryItemId || undefined,
      name: form.name.trim() || inventory.data?.find((item) => item.id === inventoryItemId)?.name || "Refacción",
      partNumber: form.partNumber.trim() || undefined,
      supplier: form.supplier.trim() || undefined,
      quantity: Math.max(1, Number(form.quantity) || 1),
      unitCost: Number(form.unitCost) || 0,
      unitPrice: form.unitPrice === "" ? undefined : Number(form.unitPrice),
      status: pending && !inventoryItemId ? "ORDERED" as const : "RECEIVED" as const,
      expectedAt: pending && !inventoryItemId && form.expectedAt ? new Date(form.expectedAt + "T12:00:00") : undefined,
    });
  };

  return (
    <section className="rounded-2xl border border-[#dfe4e9] bg-white p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-semibold text-[#1a1a1a]">
          <Package className="h-4 w-4 text-[#245ac1]" /> Piezas y refacciones
        </h3>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setOpen((o) => !o)}
          className="rounded-full text-[#245ac1] hover:bg-[#245ac1]/10"
        >
          <Plus className="h-4 w-4" /> Agregar
        </Button>
      </div>

      {open && (
        <form onSubmit={submit} className="mb-4 space-y-2 rounded-xl border border-[#dfe4e9] bg-white p-3">
          <select value={inventoryItemId} onChange={(e) => setInventoryItemId(e.target.value)} className="w-full rounded-lg border border-[#dfe4e9] bg-white p-2 text-sm text-[#1a1a1a]"><option value="">Pieza externa / sin inventario</option>{inventory.data?.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.stock} disponibles</option>)}</select>
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nombre de la pieza *" className={inputClass} required={!inventoryItemId} disabled={!!inventoryItemId} />
          <div className="grid grid-cols-2 gap-2">
            <Input value={form.partNumber} onChange={(e) => setForm({ ...form, partNumber: e.target.value })} placeholder="No. de parte" className={inputClass} />
            <Input value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} placeholder="Proveedor" className={inputClass} />
          </div>
          <Input type="number" min="0" step="0.01" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} placeholder={inventoryItemId ? "Precio definido en catálogo" : "Precio al cliente (opcional)"} disabled={!!inventoryItemId} className={inputClass} />
          <div className="grid grid-cols-2 gap-2">
            <Input type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} placeholder="Cantidad" className={inputClass} />
            <Input type="number" min="0" step="0.01" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} placeholder="Costo unitario $" className={inputClass} />
          </div>
          {!inventoryItemId && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg bg-[#f8f9fa] px-3 py-2">
              <label className="flex items-center gap-2 text-xs text-[#3d4650]">
                <input type="checkbox" checked={pending} onChange={(e) => setPending(e.target.checked)} />
                Aún no llega (pieza por llegar)
              </label>
              {pending && (
                <Input type="date" value={form.expectedAt} onChange={(e) => setForm({ ...form, expectedAt: e.target.value })} className={`${inputClass} h-8 w-40`} aria-label="Fecha estimada de llegada" />
              )}
            </div>
          )}
          <Button type="submit" size="sm" disabled={addPart.isPending} className="w-full rounded-full bg-[#1c252f] font-semibold text-white hover:bg-[#245ac1]">
            {addPart.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Guardar pieza"}
          </Button>
        </form>
      )}
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}

      {parts.length > 0 ? (
        <div className="space-y-2">
          {parts.map((p) => (
            <div key={p.id} className="flex items-center gap-3 rounded-xl border border-[#dfe4e9] bg-white px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[#1a1a1a]">{p.name}</p>
                <p className="truncate text-xs text-[#707985]">
                  {p.quantity} × {formatCurrency(p.unitPrice ?? p.unitCost)}
                  {p.partNumber ? ` · #${p.partNumber}` : ""}
                  {p.supplier ? ` · ${p.supplier}` : ""}
                </p>
                {p.status === "ORDERED" && (
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                    <PackageSearch className="h-3 w-3" /> Por llegar{p.expectedAt ? ` · ${formatDate(p.expectedAt)}` : ""}
                  </p>
                )}
              </div>
              <span className="text-sm font-semibold text-[#245ac1]">
                {formatCurrency((p.unitPrice ?? p.unitCost) * p.quantity)}
              </span>
              {p.status === "ORDERED" && (
                <button
                  onClick={() => markReceived.mutate({ id: p.id, status: "RECEIVED" })}
                  title="Marcar como recibida"
                  aria-label="Marcar como recibida"
                  className="rounded-lg p-1.5 text-[#9aa3ad] transition-colors hover:bg-emerald-500/10 hover:text-emerald-600"
                >
                  <PackageCheck className="h-4 w-4" />
                </button>
              )}
              <button
                onClick={() => deletePart.mutate({ id: p.id })}
                className="rounded-lg p-1.5 text-[#9aa3ad] transition-colors hover:bg-red-500/10 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="py-4 text-center text-sm text-[#9aa3ad]">Aún no hay piezas registradas.</p>
      )}

      <div className="mt-4 space-y-1 border-t border-[#dfe4e9] pt-3">
        <div className="flex items-center justify-between text-sm text-[#5e6670]">
          <span>Invertido (costo)</span>
          <span className="font-semibold text-[#1a1a1a]">{formatCurrency(invested)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-[#5e6670]">Total al cliente</span>
          <span className="text-lg font-bold text-[#245ac1]">{formatCurrency(total)}</span>
        </div>
      </div>
    </section>
  );
}
