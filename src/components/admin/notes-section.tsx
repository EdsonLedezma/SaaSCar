"use client";

import { useState } from "react";
import { StickyNote, Trash2, Loader2, Send } from "lucide-react";
import { Button } from "~/components/ui/button";
import { api } from "~/trpc/react";

interface Note {
  id: string;
  content: string;
  createdAt: Date;
}

function formatDateTime(d: Date): string {
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(d));
}

export function NotesSection({ vehicleId, notes }: { vehicleId: string; notes: Note[] }) {
  const utils = api.useUtils();
  const [content, setContent] = useState("");

  const invalidate = () => utils.admin.getVehicle.invalidate({ id: vehicleId });

  const addNote = api.admin.addNote.useMutation({
    onSuccess: async () => {
      setContent("");
      await invalidate();
    },
  });
  const deleteNote = api.admin.deleteNote.useMutation({ onSuccess: invalidate });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    addNote.mutate({ vehicleId, content: content.trim() });
  };

  return (
    <section className="rounded-2xl border border-[#dfe4e9] bg-white p-5">
      <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#1a1a1a]">
        <StickyNote className="h-4 w-4 text-[#245ac1]" /> Notas del proceso
      </h3>

      <form onSubmit={submit} className="mb-4 flex flex-col gap-2">
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Anota un avance del proceso..."
          rows={2}
          className="flex w-full rounded-xl border border-[#dfe4e9] bg-white px-3 py-2 text-sm text-[#1a1a1a] placeholder:text-[#9aa3ad] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#245ac1]"
        />
        <Button
          type="submit"
          size="sm"
          disabled={addNote.isPending || !content.trim()}
          className="self-end rounded-full bg-[#1c252f] font-semibold text-white hover:bg-[#245ac1]"
        >
          {addNote.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Agregar nota
        </Button>
      </form>

      {notes.length > 0 ? (
        <ul className="space-y-3">
          {notes.map((n) => (
            <li key={n.id} className="relative rounded-xl border border-[#dfe4e9] bg-white p-3 pl-4">
              <span className="absolute left-0 top-3 h-[calc(100%-1.5rem)] w-0.5 rounded-full bg-[#245ac1]/50" />
              <div className="flex items-start justify-between gap-3">
                <p className="whitespace-pre-wrap text-sm text-[#2b333b]">{n.content}</p>
                <button
                  onClick={() => deleteNote.mutate({ id: n.id })}
                  className="shrink-0 rounded-lg p-1 text-[#9aa3ad] transition-colors hover:bg-red-500/10 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1.5 text-xs text-[#9aa3ad]">{formatDateTime(n.createdAt)}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-4 text-center text-sm text-[#9aa3ad]">Sin notas todavía.</p>
      )}
    </section>
  );
}
