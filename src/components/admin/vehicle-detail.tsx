"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Pencil,
  Trash2,
  Loader2,
  Gauge,
  Fuel,
  Calendar,
  User,
  Phone,
  Hash,
  Palette,
  Cog,
  Wrench,
  Stethoscope,
  CalendarClock,
  PackageSearch,
  RotateCcw,
  Truck,
  Star,
} from "lucide-react";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/admin/modal";
import { StatusBadge } from "~/components/admin/status-badge";
import { VehicleForm, type VehicleFormValues } from "~/components/admin/vehicle-form";
import { PartsSection } from "~/components/admin/parts-section";
import { NotesSection } from "~/components/admin/notes-section";
import { ImagesSection } from "~/components/admin/images-section";
import { CustomerDocuments } from "~/components/admin/customer-documents";
import { TasksSection } from "~/components/admin/tasks-section";
import { DeliverModal, type DeliveryTarget } from "~/components/panel/deliver-modal";
import { StarRating } from "~/components/panel/star-rating";
import { partsCost, partsPrice, profit } from "~/lib/vehicle-finance";
import { TocinoAssistant } from "~/components/admin/tocino-assistant";
import {
  KANBAN_STATUSES,
  VEHICLE_STATUS_META,
  formatCurrency,
  type VehicleStatus,
} from "~/lib/vehicle-status";
import { api } from "~/trpc/react";

function formatDate(d: Date): string {
  return new Intl.DateTimeFormat("es-MX", { dateStyle: "long" }).format(new Date(d));
}

export function VehicleDetail({ id }: { id: string }) {
  const router = useRouter();
  const utils = api.useUtils();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deliverTarget, setDeliverTarget] = useState<DeliveryTarget | null>(null);

  const vehicleQuery = api.admin.getVehicle.useQuery({ id });

  const updateVehicle = api.admin.updateVehicle.useMutation({
    onSuccess: async () => {
      setEditing(false);
      await Promise.all([
        utils.admin.getVehicle.invalidate({ id }),
        utils.admin.board.invalidate(),
        utils.admin.history.invalidate(),
        utils.admin.stats.invalidate(),
      ]);
    },
  });

  const updateStatus = api.admin.updateStatus.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.admin.getVehicle.invalidate({ id }),
        utils.admin.board.invalidate(),
        utils.admin.history.invalidate(),
        utils.admin.stats.invalidate(),
      ]);
    },
  });

  const reopen = api.admin.reopenVehicle.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.admin.getVehicle.invalidate({ id }),
        utils.admin.board.invalidate(),
        utils.admin.history.invalidate(),
        utils.admin.stats.invalidate(),
      ]);
    },
  });

  const deleteVehicle = api.admin.deleteVehicle.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.admin.board.invalidate(),
        utils.admin.history.invalidate(),
        utils.admin.stats.invalidate(),
      ]);
      router.push("/panel");
    },
  });

  if (vehicleQuery.isLoading) {
    return (
      <div className="flex justify-center py-32">
        <Loader2 className="h-7 w-7 animate-spin text-[#245ac1]" />
      </div>
    );
  }

  const v = vehicleQuery.data;
  if (!v) {
    return (
      <div className="py-32 text-center">
        <p className="text-[#5e6670]">No se encontró el vehículo.</p>
        <Button asChild variant="outline" className="mt-4 rounded-full border-[#cdd3da] bg-white text-[#1a1a1a] hover:bg-[#f1f3f6]">
          <Link href="/panel">Volver al panel</Link>
        </Button>
      </div>
    );
  }

  const delivered = v.status === "DELIVERED";
  const invested = partsCost(v.parts);
  const grandTotal = partsPrice(v.parts) + v.laborCost;
  const result = profit(v.parts, v.laborCost, v.chargedTotal);
  const pendingParts = v.parts.filter((p) => p.status === "ORDERED").length;
  const deliveryTarget: DeliveryTarget = {
    id,
    label: `${v.make} ${v.model} ${v.year ?? ""}`.trim(),
    invested,
    estimated: grandTotal,
    existing: delivered
      ? {
          chargedTotal: v.chargedTotal,
          workPerformed: v.workPerformed,
          customerRating: v.customerRating,
          customerFeedback: v.customerFeedback,
        }
      : undefined,
  };
  const vehicleLabel = `${v.make} ${v.model} ${v.year ?? ""}`.trim();

  const handleUpdate = (values: VehicleFormValues) => {
    updateVehicle.mutate({
      id,
      make: values.make,
      model: values.model,
      year: values.year ?? null,
      engine: values.engine ?? null,
      plate: values.plate ?? null,
      vin: values.vin ?? null,
      color: values.color ?? null,
      ownerName: values.ownerName ?? null,
      ownerPhone: values.ownerPhone ?? null,
      arrivalDate: values.arrivalDate,
      promisedDate: values.promisedDate ?? null,
      mileage: values.mileage ?? null,
      fuelLevel: values.fuelLevel ?? null,
      status: values.status,
      workRequested: values.workRequested ?? null,
      diagnosis: values.diagnosis ?? null,
      laborCost: values.laborCost ?? 0,
    });
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Button
          asChild
          variant="ghost"
          size="icon"
          className="rounded-full text-[#5e6670] hover:bg-white hover:text-[#1a1a1a]"
        >
          <Link href="/panel">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold tracking-tight">{vehicleLabel}</h1>
          {v.engine && <p className="text-sm text-[#707985]">{v.engine}</p>}
        </div>

        {delivered ? (
          <Button
            variant="outline"
            size="sm"
            disabled={reopen.isPending}
            onClick={() => reopen.mutate({ id })}
            className="rounded-full border-[#cdd3da] bg-white text-[#1a1a1a] hover:border-[#245ac1]/40 hover:bg-[#f1f3f6] hover:text-[#245ac1]"
          >
            <RotateCcw className="h-4 w-4" /> Reabrir
          </Button>
        ) : (
          <>
            <select
              value={v.status}
              onChange={(e) => updateStatus.mutate({ id, status: e.target.value as (typeof KANBAN_STATUSES)[number] })}
              className="h-9 rounded-full border border-[#dfe4e9] bg-white px-4 text-sm text-[#1a1a1a] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#245ac1]"
            >
              {KANBAN_STATUSES.map((s) => (
                <option key={s} value={s} className="bg-white">
                  {VEHICLE_STATUS_META[s].label}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              onClick={() => setDeliverTarget(deliveryTarget)}
              className="rounded-full bg-[#1c252f] font-semibold text-white hover:bg-[#245ac1]"
            >
              <Truck className="h-4 w-4" /> Entregar auto
            </Button>
          </>
        )}

        <Button
          variant="outline"
          size="sm"
          onClick={() => setEditing(true)}
          className="rounded-full border-[#cdd3da] bg-white text-[#1a1a1a] hover:border-[#245ac1]/40 hover:bg-[#f1f3f6] hover:text-[#245ac1]"
        >
          <Pencil className="h-4 w-4" /> Editar
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setConfirmDelete(true)}
          className="rounded-full text-[#707985] hover:bg-red-500/10 hover:text-red-600"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Columna principal */}
        <div className="space-y-6 lg:col-span-2">
          {/* Resumen de entrega (histórico) */}
          {delivered && (
            <section className="rounded-2xl border border-[#245ac1]/30 bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-semibold text-[#1a1a1a]">
                  <Truck className="h-4 w-4 text-[#245ac1]" /> Resumen de entrega
                  {v.deliveredAt && (
                    <span className="font-mono text-[10px] font-normal tracking-[0.08em] text-[#707985]">
                      {formatDate(v.deliveredAt).toUpperCase()}
                    </span>
                  )}
                </h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDeliverTarget(deliveryTarget)}
                  className="rounded-full text-[#245ac1] hover:bg-[#245ac1]/10"
                >
                  <Pencil className="h-3.5 w-3.5" /> Editar
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Total label="Cobrado" value={formatCurrency(result.revenue)} />
                <Total label="Piezas (costo)" value={formatCurrency(result.cost)} />
                <Total label="Utilidad" value={formatCurrency(result.profit)} highlight />
                <Total label="Margen" value={result.margin != null ? `${Math.round(result.margin * 100)}%` : "—"} />
              </div>
              <div className="mt-5 space-y-3 border-t border-[#dfe4e9] pt-4">
                <div>
                  <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#5e6670]">
                    <Wrench className="h-3.5 w-3.5 text-[#245ac1]" /> Lo que se reparó
                  </p>
                  <p className="whitespace-pre-wrap text-sm text-[#2b333b]">
                    {v.workPerformed ?? "Sin resumen. Usa «Editar» para describir la reparación."}
                  </p>
                </div>
                <div>
                  <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#5e6670]">
                    <Star className="h-3.5 w-3.5 text-[#245ac1]" /> Opinión del cliente
                  </p>
                  <StarRating value={v.customerRating} size="sm" />
                  {v.customerFeedback && (
                    <p className="mt-1.5 text-sm italic text-[#2b333b]">“{v.customerFeedback}”</p>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Info de recepción */}
          <section className="rounded-2xl border border-[#dfe4e9] bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold text-[#1a1a1a]">Datos de recepción</h3>
              <StatusBadge status={v.status as VehicleStatus} />
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
              <InfoItem icon={<Calendar className="h-4 w-4" />} label="Llegó al taller" value={formatDate(v.arrivalDate)} />
              {v.promisedDate && (
                <InfoItem icon={<CalendarClock className="h-4 w-4" />} label="Entrega prometida" value={formatDate(v.promisedDate)} />
              )}
              <InfoItem icon={<Gauge className="h-4 w-4" />} label="Kilometraje" value={v.mileage != null ? `${v.mileage.toLocaleString("es-MX")} km` : "—"} />
              <InfoItem icon={<Fuel className="h-4 w-4" />} label="Combustible" value={v.fuelLevel != null ? `${v.fuelLevel}%` : "—"} />
              <InfoItem icon={<User className="h-4 w-4" />} label="Cliente" value={v.ownerName ?? "—"} />
              <InfoItem icon={<Phone className="h-4 w-4" />} label="Teléfono" value={v.ownerPhone ?? "—"} />
              <InfoItem icon={<Hash className="h-4 w-4" />} label="Placas" value={v.plate ?? "—"} />
              <InfoItem icon={<Palette className="h-4 w-4" />} label="Color" value={v.color ?? "—"} />
              <InfoItem icon={<Cog className="h-4 w-4" />} label="Motor" value={v.engine ?? "—"} />
              <InfoItem icon={<Hash className="h-4 w-4" />} label="VIN" value={v.vin ?? "—"} />
            </div>

            {(v.workRequested || v.diagnosis) && (
              <div className="mt-5 space-y-3 border-t border-[#dfe4e9] pt-4">
                {v.workRequested && (
                  <div>
                    <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#5e6670]">
                      <Wrench className="h-3.5 w-3.5 text-[#245ac1]" /> Trabajo solicitado
                    </p>
                    <p className="whitespace-pre-wrap text-sm text-[#2b333b]">{v.workRequested}</p>
                  </div>
                )}
                {v.diagnosis && (
                  <div>
                    <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#5e6670]">
                      <Stethoscope className="h-3.5 w-3.5 text-[#245ac1]" /> Diagnóstico
                    </p>
                    <p className="whitespace-pre-wrap text-sm text-[#2b333b]">{v.diagnosis}</p>
                  </div>
                )}
              </div>
            )}

            {/* Totales */}
            {pendingParts > 0 && (
              <p className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                <PackageSearch className="h-3.5 w-3.5" /> {pendingParts} {pendingParts === 1 ? "pieza por llegar" : "piezas por llegar"}
              </p>
            )}
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#dfe4e9] pt-4 sm:grid-cols-4">
              <Total label="Invertido en piezas" value={formatCurrency(invested)} />
              <Total label="Piezas al cliente" value={formatCurrency(partsPrice(v.parts))} />
              <Total label="Mano de obra" value={formatCurrency(v.laborCost)} />
              <Total label="Total estimado" value={formatCurrency(grandTotal)} highlight />
            </div>
          </section>

          <TasksSection vehicleId={id} tasks={v.tasks} readOnly={delivered} />
          <PartsSection vehicleId={id} parts={v.parts} />
          <NotesSection vehicleId={id} notes={v.notes} />
          <ImagesSection vehicleId={id} images={v.images} />
          <CustomerDocuments vehicleId={id} phone={v.ownerPhone} notifications={v.notifications} />
        </div>

        {/* Columna del asistente */}
        <div className="lg:col-span-1">
          <div className="lg:sticky lg:top-24">
            <TocinoAssistant vehicleId={id} vehicleLabel={vehicleLabel} />
          </div>
        </div>
      </div>

      <DeliverModal target={deliverTarget} onClose={() => setDeliverTarget(null)} />

      {/* Modal editar */}
      <Modal open={editing} onClose={() => setEditing(false)} title="Editar auto">
        <VehicleForm
          initial={{
            make: v.make,
            model: v.model,
            year: v.year,
            engine: v.engine,
            plate: v.plate,
            vin: v.vin,
            color: v.color,
            ownerName: v.ownerName,
            ownerPhone: v.ownerPhone,
            arrivalDate: v.arrivalDate,
            promisedDate: v.promisedDate,
            mileage: v.mileage,
            fuelLevel: v.fuelLevel,
            status: v.status as VehicleStatus,
            workRequested: v.workRequested,
            diagnosis: v.diagnosis,
            laborCost: v.laborCost,
          }}
          submitting={updateVehicle.isPending}
          submitLabel="Guardar cambios"
          onSubmit={handleUpdate}
        />
      </Modal>

      {/* Confirmar borrado */}
      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Eliminar auto" maxWidth="max-w-sm">
        <p className="text-sm text-[#5e6670]">
          ¿Seguro que quieres eliminar <span className="font-semibold text-[#1a1a1a]">{vehicleLabel}</span>? Se borrarán sus piezas, notas e imágenes. Esta acción no se puede deshacer.
        </p>
        <div className="mt-5 flex gap-3">
          <Button
            variant="outline"
            onClick={() => setConfirmDelete(false)}
            className="flex-1 rounded-full border-[#cdd3da] bg-white text-[#1a1a1a] hover:bg-[#f1f3f6]"
          >
            Cancelar
          </Button>
          <Button
            onClick={() => deleteVehicle.mutate({ id })}
            disabled={deleteVehicle.isPending}
            className="flex-1 rounded-full bg-red-600 font-semibold text-white hover:bg-red-700"
          >
            {deleteVehicle.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Eliminar"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function InfoItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div>
      <p className="mb-0.5 flex items-center gap-1.5 text-xs text-[#707985]">
        <span className="text-[#245ac1]/70">{icon}</span>
        {label}
      </p>
      <p className="truncate text-sm font-medium text-[#1a1a1a]">{value}</p>
    </div>
  );
}

function Total({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl border p-3 text-center ${highlight ? "border-[#245ac1]/40 bg-[#245ac1]/10" : "border-[#dfe4e9] bg-white"}`}>
      <p className="text-xs text-[#707985]">{label}</p>
      <p className={`mt-0.5 font-bold ${highlight ? "text-[#245ac1]" : "text-[#1a1a1a]"}`}>{value}</p>
    </div>
  );
}
