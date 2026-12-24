"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Modal } from "~/components/admin/modal";
import { StarRating } from "~/components/panel/star-rating";
import { formatCurrency } from "~/lib/vehicle-status";
import { api } from "~/trpc/react";

export interface DeliveryTarget {
  id: string;
  label: string;
  /** Costo invertido en piezas. */
  invested: number;
  /** Total estimado (piezas al precio del cliente + mano de obra). */
  estimated: number;
  /** Datos previos al editar una entrega ya registrada. */
  existing?: {
    chargedTotal: number | null;
    workPerformed: string | null;
    customerRating: number | null;
    customerFeedback: string | null;
  };
}

const inputClass =
  "border-[#dfe4e9] bg-white text-[#1a1a1a] placeholder:text-[#9aa3ad] focus-visible:ring-[#245ac1]";
const textareaClass = `${inputClass} w-full rounded-md border px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1`;

/** Entrega el auto (o edita su cierre): cobro, qué se reparó y opinión del cliente. */
export function DeliverModal({
  target,
  onClose,
}: {
  target: DeliveryTarget | null;
  onClose: () => void;
}) {
  const utils = api.useUtils();
  const editing = !!target?.existing;
  const [charged, setCharged] = useState("");
  const [work, setWork] = useState("");
  const [rating, setRating] = useState<number | null>(null);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!target) return;
    setCharged(String(target.existing?.chargedTotal ?? target.estimated));
    setWork(target.existing?.workPerformed ?? "");
    setRating(target.existing?.customerRating ?? null);
    setFeedback(target.existing?.customerFeedback ?? "");
    setError("");
  }, [target]);

  const done = async () => {
    await Promise.all([
      utils.admin.board.invalidate(),
      utils.admin.history.invalidate(),
      utils.admin.stats.invalidate(),
      target ? utils.admin.getVehicle.invalidate({ id: target.id }) : Promise.resolve(),
    ]);
    onClose();
  };
  const onError = (e: { message: string }) => setError(e.message);
  const deliver = api.admin.deliverVehicle.useMutation({ onSuccess: done, onError });
  const update = api.admin.updateDelivery.useMutation({ onSuccess: done, onError });
  const pending = deliver.isPending || update.isPending;

  const chargedNumber = Number(charged);
  const validCharge = charged !== "" && Number.isFinite(chargedNumber) && chargedNumber >= 0;
  const profit = validCharge && target ? chargedNumber - target.invested : null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!target || !validCharge) return;
    const payload = {
      id: target.id,
      chargedTotal: chargedNumber,
      workPerformed: work.trim() || undefined,
      customerRating: rating,
      customerFeedback: feedback.trim() || undefined,
    };
    if (editing) update.mutate(payload);
    else deliver.mutate(payload);
  };

  return (
    <Modal open={!!target} onClose={onClose} title={editing ? "Editar entrega" : "Entregar auto"} maxWidth="max-w-xl">
      {target && (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-[#5e6670]">
            {editing ? "Ajusta el cierre de " : "Registra el cierre de "}
            <span className="font-semibold text-[#1a1a1a]">{target.label}</span>
            {editing ? "." : ". Pasará al historial con su utilidad."}
          </p>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-[#5e6670]">Total cobrado al cliente *</span>
            <Input
              type="number"
              min="0"
              step="0.01"
              required
              value={charged}
              onChange={(e) => setCharged(e.target.value)}
              className={inputClass}
            />
            <span className="mt-1.5 flex flex-wrap justify-between gap-2 text-xs text-[#707985]">
              <span>Estimado: {formatCurrency(target.estimated)}</span>
              <span>Invertido en piezas: {formatCurrency(target.invested)}</span>
            </span>
          </label>

          {profit != null && (
            <div
              className={`rounded-xl border px-4 py-3 text-sm ${
                profit >= 0 ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              Utilidad: <span className="font-bold">{formatCurrency(profit)}</span>
            </div>
          )}

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-[#5e6670]">¿Qué se le reparó?</span>
            <textarea
              rows={3}
              value={work}
              onChange={(e) => setWork(e.target.value)}
              placeholder="Cambio de balatas delanteras, rectificado de discos y purga de frenos…"
              className={textareaClass}
            />
          </label>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-[#5e6670]">Opinión del cliente</span>
            <StarRating value={rating} onChange={setRating} />
            <textarea
              rows={2}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Lo que comentó el cliente al recoger su auto (opcional)"
              className={`${textareaClass} mt-2`}
            />
          </div>

          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

          <div className="flex gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="flex-1 rounded-full border-[#cdd3da] bg-white text-[#1a1a1a] hover:bg-[#f1f3f6]"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={pending || !validCharge}
              className="flex-1 rounded-full bg-[#1c252f] font-semibold text-white hover:bg-[#245ac1]"
            >
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : editing ? "Guardar cambios" : "Entregar y archivar"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
