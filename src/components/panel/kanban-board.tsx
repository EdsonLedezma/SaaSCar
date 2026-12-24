"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  Car,
  CheckCircle2,
  Clock,
  Loader2,
  PackageSearch,
  Plus,
  Search,
  Wallet,
  Wrench,
} from "lucide-react";

import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Modal } from "~/components/admin/modal";
import { VehicleForm, type VehicleFormValues } from "~/components/admin/vehicle-form";
import { DeliverModal, type DeliveryTarget } from "~/components/panel/deliver-modal";
import {
  KANBAN_STATUSES,
  VEHICLE_STATUS_META,
  daysSince,
  formatCurrency,
  formatDate,
  type VehicleStatus,
} from "~/lib/vehicle-status";
import { cn } from "~/lib/utils";
import { api, type RouterOutputs } from "~/trpc/react";

type BoardVehicle = RouterOutputs["admin"]["board"][number];
type KanbanStatus = (typeof KANBAN_STATUSES)[number];

export function KanbanBoard() {
  const utils = api.useUtils();
  const [search, setSearch] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [deliver, setDeliver] = useState<DeliveryTarget | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<KanbanStatus | null>(null);

  const term = search.trim() || undefined;
  const board = api.admin.board.useQuery({ search: term });
  const stats = api.admin.stats.useQuery();

  const createVehicle = api.admin.createVehicle.useMutation({
    onSuccess: async () => {
      setShowNew(false);
      await Promise.all([utils.admin.board.invalidate(), utils.admin.stats.invalidate()]);
    },
  });

  const move = api.admin.updateStatus.useMutation({
    // Mueve la tarjeta al instante y revierte si el servidor falla.
    onMutate: async ({ id, status }) => {
      await utils.admin.board.cancel();
      const previous = utils.admin.board.getData({ search: term });
      utils.admin.board.setData({ search: term }, (old) =>
        old?.map((v) => (v.id === id ? { ...v, status } : v)),
      );
      return { previous };
    },
    onError: (_error, _vars, context) => {
      utils.admin.board.setData({ search: term }, context?.previous);
    },
    onSettled: async () => {
      await Promise.all([utils.admin.board.invalidate(), utils.admin.stats.invalidate()]);
    },
  });

  const vehicles = board.data ?? [];
  const byStatus = (status: KanbanStatus) => vehicles.filter((v) => v.status === status);

  const drop = (status: KanbanStatus) => {
    const id = dragging;
    setDragging(null);
    setOverColumn(null);
    const vehicle = vehicles.find((v) => v.id === id);
    if (!vehicle || vehicle.status === status) return;
    move.mutate({ id: vehicle.id, status });
  };

  const openDeliver = (v: BoardVehicle) =>
    setDeliver({
      id: v.id,
      label: `${v.make} ${v.model} ${v.year ?? ""}`.trim(),
      invested: v.invested,
      estimated: v.estimated,
    });

  return (
    <div>
      {/* Encabezado */}
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-[#dfe4e9] pb-8">
        <div>
          <p className="font-mono text-[11px] font-bold tracking-[0.11em] text-[#245ac1]">01 — TABLERO</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.06em] md:text-5xl">Autos en el taller</h1>
          <p className="mt-2 text-sm text-[#5e6670]">Arrastra cada auto entre etapas, como un proyecto</p>
        </div>
        <Button
          onClick={() => setShowNew(true)}
          className="h-11 rounded-full bg-[#1c252f] px-5 font-semibold text-white hover:bg-[#245ac1]"
        >
          <Plus className="h-4 w-4" />
          Agregar auto
        </Button>
      </div>

      {/* Indicadores */}
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={<Wrench className="h-5 w-5" />} label="Autos en proceso" value={stats.data?.activeVehicles ?? "—"} />
        <StatCard
          icon={<CheckCircle2 className="h-5 w-5" />}
          label="Listos para entrega"
          value={stats.data?.readyVehicles ?? "—"}
        />
        <StatCard
          icon={<PackageSearch className="h-5 w-5" />}
          label="Piezas por llegar"
          value={stats.data?.pendingParts ?? "—"}
        />
        <StatCard
          icon={<Wallet className="h-5 w-5" />}
          label="Invertido en autos activos"
          value={stats.data ? formatCurrency(stats.data.investedActive) : "—"}
        />
      </div>

      {/* Búsqueda */}
      <div className="relative mb-6 w-full sm:w-80">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#707985]" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar marca, placa, cliente..."
          className="border-[#dfe4e9] bg-white pl-9 text-[#1a1a1a] placeholder:text-[#9aa3ad] focus-visible:ring-[#245ac1]"
        />
      </div>

      {board.isLoading ? (
        <div className="flex justify-center py-24">
          <Loader2 className="h-6 w-6 animate-spin text-[#245ac1]" />
        </div>
      ) : (
        <div className="-mx-5 overflow-x-auto px-5 pb-4 md:-mx-8 md:px-8">
          <div className="grid min-w-[1180px] grid-cols-5 gap-4">
            {KANBAN_STATUSES.map((status) => {
              const items = byStatus(status);
              const meta = VEHICLE_STATUS_META[status];
              const invested = items.reduce((s, v) => s + v.invested, 0);
              return (
                <section
                  key={status}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setOverColumn(status);
                  }}
                  onDragLeave={() => setOverColumn((c) => (c === status ? null : c))}
                  onDrop={(e) => {
                    e.preventDefault();
                    drop(status);
                  }}
                  className={cn(
                    "flex min-h-[420px] flex-col rounded-2xl border bg-[#f1f3f6]/70 p-3 transition-colors",
                    overColumn === status && dragging ? "border-[#245ac1] bg-[#245ac1]/5" : "border-[#dfe4e9]",
                  )}
                >
                  <header className="mb-3 px-1">
                    <div className="flex items-center justify-between">
                      <h2 className="flex items-center gap-2 text-sm font-semibold">
                        <span className={cn("h-2 w-2 rounded-full", meta.dot)} />
                        {meta.label}
                      </h2>
                      <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] text-[#5e6670] ring-1 ring-[#dfe4e9]">
                        {items.length}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[10px] tracking-[0.08em] text-[#707985]">
                      {invested > 0 ? `INVERTIDO ${formatCurrency(invested)}` : "SIN INVERSIÓN"}
                    </p>
                  </header>

                  <div className="flex flex-1 flex-col gap-3">
                    {items.map((v) => (
                      <VehicleCard
                        key={v.id}
                        vehicle={v}
                        dragging={dragging === v.id}
                        onDragStart={() => setDragging(v.id)}
                        onDragEnd={() => {
                          setDragging(null);
                          setOverColumn(null);
                        }}
                        onMove={(s) => move.mutate({ id: v.id, status: s })}
                        onDeliver={() => openDeliver(v)}
                      />
                    ))}
                    {items.length === 0 && (
                      <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-[#cdd3da] p-6 text-center text-xs text-[#9aa3ad]">
                        Suelta un auto aquí
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {!board.isLoading && vehicles.length === 0 && !term && (
        <div className="mt-2 rounded-2xl border border-dashed border-[#cdd3da] bg-white py-16 text-center">
          <Car className="mx-auto mb-3 h-10 w-10 text-[#9aa3ad]" />
          <p className="text-[#5e6670]">Aún no tienes autos en el taller.</p>
          <Button
            onClick={() => setShowNew(true)}
            variant="outline"
            className="mt-4 rounded-full border-[#cdd3da] bg-white text-[#1a1a1a] hover:border-[#245ac1] hover:bg-white hover:text-[#245ac1]"
          >
            <Plus className="h-4 w-4" /> Registrar el primero
          </Button>
        </div>
      )}

      <Modal open={showNew} onClose={() => setShowNew(false)} title="Agregar nuevo auto">
        <VehicleForm
          submitting={createVehicle.isPending}
          submitLabel="Crear auto"
          onSubmit={(values: VehicleFormValues) => {
            const { status, ...rest } = values;
            createVehicle.mutate({ ...rest, status: status === "DELIVERED" ? undefined : status });
          }}
        />
        {createVehicle.isError && (
          <p className="mt-3 text-sm text-red-600">{createVehicle.error.message || "No se pudo crear el auto"}</p>
        )}
      </Modal>

      <DeliverModal target={deliver} onClose={() => setDeliver(null)} />
    </div>
  );
}

function VehicleCard({
  vehicle: v,
  dragging,
  onDragStart,
  onDragEnd,
  onMove,
  onDeliver,
}: {
  vehicle: BoardVehicle;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onMove: (status: KanbanStatus) => void;
  onDeliver: () => void;
}) {
  const days = daysSince(v.arrivalDate);
  const overdue = v.promisedDate != null && new Date(v.promisedDate).getTime() < Date.now() && v.status !== "READY";
  const progress = v.tasksTotal ? Math.round((v.tasksDone / v.tasksTotal) * 100) : null;

  return (
    <article
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", v.id);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={cn(
        "group cursor-grab rounded-xl border border-[#dfe4e9] bg-white p-3.5 shadow-[0_1px_0_rgba(26,26,26,0.03)] transition-all hover:border-[#245ac1]/40 hover:shadow-[0_12px_30px_-18px_rgba(36,90,193,0.35)] active:cursor-grabbing",
        dragging && "opacity-40",
      )}
    >
      <Link href={`/panel/autos/${v.id}`} draggable={false} className="block">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[15px] font-semibold leading-tight tracking-[-0.02em]">
            {v.make} {v.model} {v.year ?? ""}
          </h3>
          {v.plate && (
            <span className="shrink-0 rounded border border-[#cdd3da] px-1.5 py-0.5 font-mono text-[10px] tracking-wider text-[#3d4650]">
              {v.plate}
            </span>
          )}
        </div>
        {v.ownerName && <p className="mt-1 truncate text-xs text-[#5e6670]">{v.ownerName}</p>}
        {v.workRequested && (
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#707985]">{v.workRequested}</p>
        )}

        {progress != null && (
          <div className="mt-3">
            <div className="mb-1 flex justify-between font-mono text-[10px] text-[#707985]">
              <span>ACTIVIDADES</span>
              <span>
                {v.tasksDone}/{v.tasksTotal}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[#eef0f3]">
              <div
                className={cn("h-full rounded-full transition-all", progress === 100 ? "bg-emerald-500" : "bg-[#245ac1]")}
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {v.pendingParts > 0 && (
            <Badge tone="amber" icon={<PackageSearch className="h-3 w-3" />}>
              {v.pendingParts} {v.pendingParts === 1 ? "pieza por llegar" : "piezas por llegar"}
              {v.nextArrival ? ` · ${formatDate(v.nextArrival)}` : ""}
            </Badge>
          )}
          {overdue && (
            <Badge tone="red" icon={<AlertTriangle className="h-3 w-3" />}>
              Atrasado
            </Badge>
          )}
          {v.promisedDate && !overdue && (
            <Badge tone="gray" icon={<CalendarClock className="h-3 w-3" />}>
              Entrega {formatDate(v.promisedDate)}
            </Badge>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-[#eef0f3] pt-2.5 text-xs">
          <span className="inline-flex items-center gap-1 text-[#707985]">
            <Clock className="h-3 w-3" /> {days === 0 ? "Llegó hoy" : `${days} d en taller`}
          </span>
          <span className="font-semibold text-[#245ac1]">{formatCurrency(v.invested)}</span>
        </div>
      </Link>

      <div className="mt-2.5 flex items-center gap-2">
        {v.status === "READY" ? (
          <button
            onClick={onDeliver}
            className="h-8 flex-1 rounded-full bg-[#1c252f] text-xs font-semibold text-white transition-colors hover:bg-[#245ac1]"
          >
            Entregar auto
          </button>
        ) : (
          <select
            aria-label="Mover a otra etapa"
            value={v.status}
            onChange={(e) => onMove(e.target.value as KanbanStatus)}
            className="h-8 flex-1 rounded-full border border-[#dfe4e9] bg-white px-3 text-xs text-[#3d4650] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#245ac1]"
          >
            {KANBAN_STATUSES.map((s) => (
              <option key={s} value={s}>
                {VEHICLE_STATUS_META[s as VehicleStatus].label}
              </option>
            ))}
          </select>
        )}
      </div>
    </article>
  );
}

function Badge({
  tone,
  icon,
  children,
}: {
  tone: "amber" | "red" | "gray";
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  const tones = {
    amber: "border-amber-200 bg-amber-50 text-amber-800",
    red: "border-red-200 bg-red-50 text-red-700",
    gray: "border-[#dfe4e9] bg-[#f8f9fa] text-[#5e6670]",
  };
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium", tones[tone])}>
      {icon}
      {children}
    </span>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#dfe4e9] bg-white p-5 shadow-[0_1px_0_rgba(26,26,26,0.03)]">
      <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#245ac1]/10 text-[#245ac1]">
        {icon}
      </div>
      <div className="text-2xl font-semibold tracking-[-0.04em] text-[#1a1a1a] md:text-3xl">{value}</div>
      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.11em] text-[#707985]">{label}</p>
    </div>
  );
}
