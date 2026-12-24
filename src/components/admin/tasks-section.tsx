"use client";

import { useState } from "react";
import { Check, ListChecks, Plus, Trash2 } from "lucide-react";

import { Input } from "~/components/ui/input";
import { cn } from "~/lib/utils";
import { api } from "~/trpc/react";

interface Task {
  id: string;
  title: string;
  done: boolean;
  doneAt: Date | null;
}

/** Checklist de actividades del trabajo: da el avance que se ve en la tarjeta del tablero. */
export function TasksSection({ vehicleId, tasks, readOnly }: { vehicleId: string; tasks: Task[]; readOnly?: boolean }) {
  const utils = api.useUtils();
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");

  const refresh = async () => {
    await Promise.all([utils.admin.getVehicle.invalidate({ id: vehicleId }), utils.admin.board.invalidate()]);
  };
  const onError = (e: { message: string }) => setError(e.message);

  const add = api.admin.addTask.useMutation({
    onSuccess: async () => {
      setTitle("");
      setError("");
      await refresh();
    },
    onError,
  });
  const toggle = api.admin.toggleTask.useMutation({ onSuccess: refresh, onError });
  const remove = api.admin.deleteTask.useMutation({ onSuccess: refresh, onError });

  const done = tasks.filter((t) => t.done).length;
  const progress = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  return (
    <section className="rounded-2xl border border-[#dfe4e9] bg-white p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-semibold text-[#1a1a1a]">
          <ListChecks className="h-4 w-4 text-[#245ac1]" /> Actividades
        </h3>
        {tasks.length > 0 && (
          <span className="font-mono text-[11px] text-[#707985]">
            {done}/{tasks.length} · {progress}%
          </span>
        )}
      </div>

      {tasks.length > 0 && (
        <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-[#eef0f3]">
          <div
            className={cn("h-full rounded-full transition-all", progress === 100 ? "bg-emerald-500" : "bg-[#245ac1]")}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {!readOnly && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (title.trim()) add.mutate({ vehicleId, title });
          }}
          className="mb-3 flex gap-2"
        >
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Nueva actividad: cambiar balatas, purgar frenos…"
            className="border-[#dfe4e9] bg-white text-[#1a1a1a] placeholder:text-[#9aa3ad] focus-visible:ring-[#245ac1]"
          />
          <button
            type="submit"
            disabled={add.isPending || !title.trim()}
            aria-label="Agregar actividad"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1c252f] text-white transition-colors hover:bg-[#245ac1] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
          </button>
        </form>
      )}
      {error && <p role="alert" className="mb-2 text-sm text-red-600">{error}</p>}

      {tasks.length > 0 ? (
        <ul className="space-y-1.5">
          {tasks.map((t) => (
            <li key={t.id} className="group flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-[#f8f9fa]">
              <button
                type="button"
                disabled={readOnly || toggle.isPending}
                onClick={() => toggle.mutate({ id: t.id, done: !t.done })}
                aria-label={t.done ? "Marcar pendiente" : "Marcar hecha"}
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                  t.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-[#cdd3da] bg-white hover:border-[#245ac1]",
                )}
              >
                {t.done && <Check className="h-3.5 w-3.5" />}
              </button>
              <span className={cn("flex-1 text-sm", t.done ? "text-[#9aa3ad] line-through" : "text-[#2b333b]")}>{t.title}</span>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => remove.mutate({ id: t.id })}
                  aria-label="Eliminar actividad"
                  className="rounded-lg p-1 text-[#9aa3ad] opacity-0 transition-opacity hover:bg-red-500/10 hover:text-red-600 group-hover:opacity-100 focus-visible:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-3 text-center text-sm text-[#9aa3ad]">Divide el trabajo en actividades para ver el avance en el tablero.</p>
      )}
    </section>
  );
}
