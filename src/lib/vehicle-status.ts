export type VehicleStatus =
  | "RECEIVED"
  | "DIAGNOSING"
  | "WAITING_PARTS"
  | "IN_PROGRESS"
  | "READY"
  | "DELIVERED";

interface StatusMeta {
  label: string;
  /** Clases de color para badges (texto + fondo + borde). */
  badge: string;
  dot: string;
}

export const VEHICLE_STATUS_META: Record<VehicleStatus, StatusMeta> = {
  RECEIVED: {
    label: "Recibido",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
    dot: "bg-sky-500",
  },
  DIAGNOSING: {
    label: "Diagnóstico",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    dot: "bg-amber-500",
  },
  WAITING_PARTS: {
    label: "Esperando piezas",
    badge: "bg-orange-50 text-orange-700 border-orange-200",
    dot: "bg-orange-500",
  },
  IN_PROGRESS: {
    label: "En reparación",
    badge: "bg-violet-50 text-violet-700 border-violet-200",
    dot: "bg-violet-500",
  },
  READY: {
    label: "Listo para entrega",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
  },
  DELIVERED: {
    label: "Entregado",
    badge: "bg-zinc-100 text-zinc-600 border-zinc-200",
    dot: "bg-zinc-500",
  },
};

export const VEHICLE_STATUS_ORDER: VehicleStatus[] = [
  "RECEIVED",
  "DIAGNOSING",
  "WAITING_PARTS",
  "IN_PROGRESS",
  "READY",
  "DELIVERED",
];

export const FUEL_LEVELS = [
  { value: 0, label: "Vacío (E)" },
  { value: 25, label: "1/4" },
  { value: 50, label: "1/2" },
  { value: 75, label: "3/4" },
  { value: 100, label: "Lleno (F)" },
];

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(value);
}

/** Columnas del tablero kanban (los entregados viven en el histórico). */
export const KANBAN_STATUSES: Exclude<VehicleStatus, "DELIVERED">[] = [
  "RECEIVED",
  "DIAGNOSING",
  "WAITING_PARTS",
  "IN_PROGRESS",
  "READY",
];

export function formatDate(d: Date | string): string {
  return new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short", year: "numeric" }).format(
    new Date(d),
  );
}

/** Días completos transcurridos desde una fecha. */
export function daysSince(d: Date | string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000));
}
