"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Input } from "~/components/ui/input";
import { Button } from "~/components/ui/button";
import {
  FUEL_LEVELS,
  KANBAN_STATUSES,
  VEHICLE_STATUS_META,
  type VehicleStatus,
} from "~/lib/vehicle-status";

export interface VehicleFormValues {
  make: string;
  model: string;
  year?: number;
  engine?: string;
  plate?: string;
  vin?: string;
  color?: string;
  ownerName?: string;
  ownerPhone?: string;
  arrivalDate?: Date;
  promisedDate?: Date;
  mileage?: number;
  fuelLevel?: number;
  status: VehicleStatus;
  workRequested?: string;
  diagnosis?: string;
  laborCost?: number;
}

interface InitialVehicle {
  make: string;
  model: string;
  year?: number | null;
  engine?: string | null;
  plate?: string | null;
  vin?: string | null;
  color?: string | null;
  ownerName?: string | null;
  ownerPhone?: string | null;
  arrivalDate?: Date;
  promisedDate?: Date | null;
  mileage?: number | null;
  fuelLevel?: number | null;
  status?: VehicleStatus;
  workRequested?: string | null;
  diagnosis?: string | null;
  laborCost?: number;
}

const inputClass =
  "border-[#dfe4e9] bg-white text-[#1a1a1a] placeholder:text-[#9aa3ad] focus-visible:ring-[#245ac1]";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-[#5e6670]">{label}</span>
      {children}
    </label>
  );
}

function toDateInput(d?: Date): string {
  const date = d ?? new Date();
  return date.toISOString().slice(0, 10);
}

export function VehicleForm({
  initial,
  submitting,
  submitLabel = "Guardar",
  onSubmit,
}: {
  initial?: InitialVehicle;
  submitting?: boolean;
  submitLabel?: string;
  onSubmit: (values: VehicleFormValues) => void;
}) {
  const [v, setV] = useState({
    make: initial?.make ?? "",
    model: initial?.model ?? "",
    year: initial?.year?.toString() ?? "",
    engine: initial?.engine ?? "",
    plate: initial?.plate ?? "",
    vin: initial?.vin ?? "",
    color: initial?.color ?? "",
    ownerName: initial?.ownerName ?? "",
    ownerPhone: initial?.ownerPhone ?? "",
    arrivalDate: toDateInput(initial?.arrivalDate),
    promisedDate: initial?.promisedDate ? toDateInput(initial.promisedDate) : "",
    mileage: initial?.mileage?.toString() ?? "",
    fuelLevel: initial?.fuelLevel != null ? initial.fuelLevel.toString() : "",
    status: initial?.status ?? ("RECEIVED" as VehicleStatus),
    workRequested: initial?.workRequested ?? "",
    diagnosis: initial?.diagnosis ?? "",
    laborCost: initial?.laborCost != null ? initial.laborCost.toString() : "",
  });

  const set = (key: keyof typeof v, value: string) => setV((p) => ({ ...p, [key]: value }));

  const num = (s: string): number | undefined => {
    if (s.trim() === "") return undefined;
    const n = Number(s);
    return Number.isFinite(n) ? n : undefined;
  };
  const str = (s: string): string | undefined => (s.trim() === "" ? undefined : s.trim());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!v.make.trim() || !v.model.trim()) return;
    onSubmit({
      make: v.make.trim(),
      model: v.model.trim(),
      year: num(v.year),
      engine: str(v.engine),
      plate: str(v.plate),
      vin: str(v.vin),
      color: str(v.color),
      ownerName: str(v.ownerName),
      ownerPhone: str(v.ownerPhone),
      arrivalDate: v.arrivalDate ? new Date(v.arrivalDate + "T12:00:00") : undefined,
      promisedDate: v.promisedDate ? new Date(v.promisedDate + "T12:00:00") : undefined,
      mileage: num(v.mileage),
      fuelLevel: num(v.fuelLevel),
      status: v.status,
      workRequested: str(v.workRequested),
      diagnosis: str(v.diagnosis),
      laborCost: num(v.laborCost),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Marca *">
          <Input value={v.make} onChange={(e) => set("make", e.target.value)} placeholder="Chevrolet" className={inputClass} required />
        </Field>
        <Field label="Modelo *">
          <Input value={v.model} onChange={(e) => set("model", e.target.value)} placeholder="Malibu" className={inputClass} required />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Año">
          <Input type="number" value={v.year} onChange={(e) => set("year", e.target.value)} placeholder="2013" className={inputClass} />
        </Field>
        <Field label="Motor">
          <Input value={v.engine} onChange={(e) => set("engine", e.target.value)} placeholder="V6 3.6L" className={inputClass} />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Placas">
          <Input value={v.plate} onChange={(e) => set("plate", e.target.value)} placeholder="ABC-123" className={inputClass} />
        </Field>
        <Field label="Color">
          <Input value={v.color} onChange={(e) => set("color", e.target.value)} placeholder="Gris" className={inputClass} />
        </Field>
      </div>

      <Field label="VIN / No. de serie">
        <Input value={v.vin} onChange={(e) => set("vin", e.target.value)} placeholder="1G11..." className={inputClass} />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Cliente">
          <Input value={v.ownerName} onChange={(e) => set("ownerName", e.target.value)} placeholder="Nombre" className={inputClass} />
        </Field>
        <Field label="Teléfono">
          <Input value={v.ownerPhone} onChange={(e) => set("ownerPhone", e.target.value)} placeholder="614..." className={inputClass} />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="Llegó (fecha)">
          <Input type="date" value={v.arrivalDate} onChange={(e) => set("arrivalDate", e.target.value)} className={inputClass} />
        </Field>
        <Field label="Kilometraje">
          <Input type="number" value={v.mileage} onChange={(e) => set("mileage", e.target.value)} placeholder="120000" className={inputClass} />
        </Field>
        <Field label="Entrega prometida">
          <Input type="date" value={v.promisedDate} onChange={(e) => set("promisedDate", e.target.value)} className={inputClass} />
        </Field>
        <Field label="Combustible">
          <select
            value={v.fuelLevel}
            onChange={(e) => set("fuelLevel", e.target.value)}
            className="flex h-9 w-full rounded-md border border-[#dfe4e9] bg-white px-3 py-1 text-sm text-[#1a1a1a] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#245ac1]"
          >
            <option value="" className="bg-white">—</option>
            {FUEL_LEVELS.map((f) => (
              <option key={f.value} value={f.value} className="bg-white">
                {f.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {initial?.status === "DELIVERED" ? (
          <div />
        ) : (
          <Field label="Etapa">
          <select
            value={v.status}
            onChange={(e) => set("status", e.target.value)}
            className="flex h-9 w-full rounded-md border border-[#dfe4e9] bg-white px-3 py-1 text-sm text-[#1a1a1a] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#245ac1]"
          >
            {KANBAN_STATUSES.map((s) => (
              <option key={s} value={s} className="bg-white">
                {VEHICLE_STATUS_META[s].label}
              </option>
            ))}
          </select>
          </Field>
        )}
        <Field label="Mano de obra ($)">
          <Input type="number" value={v.laborCost} onChange={(e) => set("laborCost", e.target.value)} placeholder="0" className={inputClass} />
        </Field>
      </div>

      <Field label="Trabajo solicitado">
        <textarea
          value={v.workRequested}
          onChange={(e) => set("workRequested", e.target.value)}
          placeholder="Cambio de bomba de agua, afinación..."
          rows={2}
          className="flex w-full rounded-md border border-[#dfe4e9] bg-white px-3 py-2 text-sm text-[#1a1a1a] placeholder:text-[#9aa3ad] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#245ac1]"
        />
      </Field>

      <Field label="Diagnóstico">
        <textarea
          value={v.diagnosis}
          onChange={(e) => set("diagnosis", e.target.value)}
          placeholder="Hallazgos del diagnóstico..."
          rows={2}
          className="flex w-full rounded-md border border-[#dfe4e9] bg-white px-3 py-2 text-sm text-[#1a1a1a] placeholder:text-[#9aa3ad] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#245ac1]"
        />
      </Field>

      <Button
        type="submit"
        disabled={submitting}
        className="w-full rounded-full bg-[#1c252f] font-semibold text-white hover:bg-[#245ac1]"
      >
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : submitLabel}
      </Button>
    </form>
  );
}
