"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Package, Pencil, Plus } from "lucide-react";
import { api } from "~/trpc/react";
import { formatCurrency } from "~/lib/vehicle-status";
import { cn } from "~/lib/utils";

const field =
  "h-10 w-full rounded-lg border border-[#dfe4e9] bg-white px-3 text-sm text-[#1a1a1a] placeholder:text-[#9aa3ad] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#245ac1]";
const label = "block font-mono text-[10px] font-semibold uppercase tracking-[0.11em] text-[#5e6670]";
const primaryBtn =
  "h-10 rounded-full bg-[#1c252f] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#245ac1] disabled:opacity-50";
const outlineBtn =
  "h-10 rounded-full border border-[#cdd3da] bg-white px-5 text-sm font-semibold text-[#1a1a1a] transition-colors hover:border-[#245ac1] hover:text-[#245ac1] disabled:opacity-50";

const EMPTY_FORM = { name: "", sku: "", supplier: "", stock: "0", minimumStock: "0", unitCost: "0", unitPrice: "" };

export function InventoryPanel() {
  const utils = api.useUtils();
  const items = api.admin.listInventory.useQuery();
  const [error, setError] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState("");
  const [edit, setEdit] = useState({ name: "", sku: "", supplier: "", minimumStock: "0", unitCost: "0", unitPrice: "" });
  const create = api.admin.createInventoryItem.useMutation({
    onSuccess: async () => { setError(""); setForm(EMPTY_FORM); await utils.admin.listInventory.invalidate(); },
    onError: (e) => setError(e.message),
  });
  const adjust = api.admin.adjustInventory.useMutation({
    onSuccess: async () => { setError(""); await utils.admin.listInventory.invalidate(); },
    onError: (e) => setError(e.message),
  });
  const update = api.admin.updateInventoryItem.useMutation({
    onSuccess: async () => { setEditing(""); setError(""); await utils.admin.listInventory.invalidate(); },
    onError: (e) => setError(e.message),
  });

  const lowStock = items.data?.filter((i) => i.stock <= i.minimumStock).length ?? 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#dfe4e9] pb-8">
        <div>
          <p className="font-mono text-[11px] font-bold tracking-[0.11em] text-[#245ac1]">02 — INVENTARIO</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.06em] md:text-5xl">Inventario</h1>
          <p className="mt-2 text-sm text-[#5e6670]">
            Existencias y movimientos de refacciones
            {items.data && (
              <>
                {" · "}
                {items.data.length} artículos
                {lowStock > 0 && <span className="font-semibold text-red-600"> · {lowStock} por reponer</span>}
              </>
            )}
          </p>
        </div>
        <Link href="/panel" className={cn(outlineBtn, "inline-flex items-center gap-2 leading-10")}>
          <ArrowLeft className="h-4 w-4" /> Volver al taller
        </Link>
      </div>

      <form
        className="rounded-2xl border border-[#dfe4e9] bg-white p-6"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate({
            name: form.name,
            sku: form.sku || undefined,
            supplier: form.supplier || undefined,
            stock: Number(form.stock),
            minimumStock: Number(form.minimumStock),
            unitCost: Number(form.unitCost),
            unitPrice: form.unitPrice ? Number(form.unitPrice) : undefined,
          });
        }}
      >
        <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold tracking-[-0.025em]">
          <Plus className="h-4 w-4 text-[#245ac1]" /> Nueva refacción
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className={label}>Refacción<input required className={cn(field, "mt-1.5")} placeholder="Pastillas de freno" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className={label}>SKU / número de parte<input className={cn(field, "mt-1.5")} value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></label>
          <label className={label}>Proveedor<input className={cn(field, "mt-1.5")} value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} /></label>
          <label className={label}>Existencia inicial<input type="number" min="0" required className={cn(field, "mt-1.5")} value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></label>
          <label className={label}>Mínimo<input type="number" min="0" required className={cn(field, "mt-1.5")} value={form.minimumStock} onChange={(e) => setForm({ ...form, minimumStock: e.target.value })} /></label>
          <label className={label}>Costo unitario<input type="number" min="0" step="0.01" required className={cn(field, "mt-1.5")} value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} /></label>
          <label className={label}>Precio al cliente<input type="number" min="0" step="0.01" className={cn(field, "mt-1.5")} value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} /></label>
        </div>
        <button disabled={create.isPending} className={cn(primaryBtn, "mt-6")}>Agregar refacción</button>
      </form>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      {items.data?.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[#cdd3da] py-16 text-center">
          <Package className="mx-auto mb-3 h-10 w-10 text-[#9aa3ad]" />
          <p className="text-[#5e6670]">Aún no hay refacciones registradas.</p>
        </div>
      )}

      <div className="space-y-4">
        {items.data?.map((item) => {
          const low = item.stock <= item.minimumStock;
          return (
            <div key={item.id} className="rounded-2xl border border-[#dfe4e9] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <strong className="text-lg font-semibold tracking-[-0.025em]">{item.name}</strong>
                  <p className="mt-1 font-mono text-[10px] tracking-[0.08em] text-[#707985]">
                    {item.sku ?? "SIN SKU"} · {item.supplier ?? "SIN PROVEEDOR"} · COSTO {formatCurrency(item.unitCost)} · PRECIO {formatCurrency(item.unitPrice ?? item.unitCost)}
                  </p>
                </div>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
                    low ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700",
                  )}
                >
                  <span className={cn("h-1.5 w-1.5 rounded-full", low ? "bg-red-500" : "bg-emerald-500")} />
                  {item.stock} en existencia{low && " · reponer"}
                </span>
              </div>

              <button
                type="button"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#245ac1] hover:underline"
                onClick={() => {
                  setEditing(editing === item.id ? "" : item.id);
                  setEdit({ name: item.name, sku: item.sku ?? "", supplier: item.supplier ?? "", minimumStock: String(item.minimumStock), unitCost: String(item.unitCost), unitPrice: item.unitPrice == null ? "" : String(item.unitPrice) });
                }}
              >
                <Pencil className="h-3 w-3" /> Editar catálogo
              </button>

              {editing === item.id && (
                <form
                  className="mt-3 grid gap-3 rounded-xl bg-[#f8f9fa] p-4 sm:grid-cols-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    update.mutate({ id: item.id, name: edit.name, sku: edit.sku, supplier: edit.supplier, minimumStock: Number(edit.minimumStock), unitCost: Number(edit.unitCost), unitPrice: edit.unitPrice ? Number(edit.unitPrice) : null });
                  }}
                >
                  <input className={field} required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="Nombre" />
                  <input className={field} value={edit.sku} onChange={(e) => setEdit({ ...edit, sku: e.target.value })} placeholder="SKU" />
                  <input className={field} value={edit.supplier} onChange={(e) => setEdit({ ...edit, supplier: e.target.value })} placeholder="Proveedor" />
                  <input className={field} type="number" min="0" required value={edit.minimumStock} onChange={(e) => setEdit({ ...edit, minimumStock: e.target.value })} placeholder="Mínimo" />
                  <input className={field} type="number" min="0" step="0.01" required value={edit.unitCost} onChange={(e) => setEdit({ ...edit, unitCost: e.target.value })} placeholder="Costo" />
                  <input className={field} type="number" min="0" step="0.01" value={edit.unitPrice} onChange={(e) => setEdit({ ...edit, unitPrice: e.target.value })} placeholder="Precio" />
                  <button disabled={update.isPending} className={cn(primaryBtn, "sm:col-span-3 sm:justify-self-start")}>Guardar cambios</button>
                </form>
              )}

              <form
                className="mt-4 flex flex-wrap gap-2 border-t border-[#dfe4e9] pt-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const data = new FormData(form);
                  adjust.mutate({ itemId: item.id, quantity: Number(data.get("quantity")), reason: String(data.get("reason")) });
                  form.reset();
                }}
              >
                <input name="quantity" type="number" required step="1" placeholder="+ entrada / − ajuste" className={cn(field, "w-48")} />
                <input name="reason" required minLength={3} placeholder="Motivo del movimiento" className={cn(field, "min-w-[200px] flex-1")} />
                <button disabled={adjust.isPending} className={outlineBtn}>Registrar movimiento</button>
              </form>

              {item.movements.length > 0 && (
                <div className="mt-3 space-y-0.5 font-mono text-[11px] text-[#707985]">
                  {item.movements.map((m) => (
                    <p key={m.id}>
                      {new Date(m.createdAt).toLocaleDateString("es-MX")} ·{" "}
                      <span className={m.quantity > 0 ? "text-emerald-600" : "text-red-600"}>{m.quantity > 0 ? "+" : ""}{m.quantity}</span> · {m.reason}
                    </p>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
