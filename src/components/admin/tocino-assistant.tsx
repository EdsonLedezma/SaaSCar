"use client";

import { useRef, useState, useEffect } from "react";
import Image from "next/image";
import ReactMarkdown from "react-markdown";
import { Send, Loader2, Sparkles } from "lucide-react";
import { Input } from "~/components/ui/input";
import { Button } from "~/components/ui/button";
import { api } from "~/trpc/react";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

const QUICK = [
  "¿Cómo cambio la bomba de agua? ¿Qué dados ocupo?",
  "Pasos y torque para cambiar balatas delanteras",
  "Herramienta para sacar la marcha",
  "Procedimiento de afinación mayor",
];

export function TocinoAssistant({
  vehicleId,
  vehicleLabel,
}: {
  vehicleId?: string;
  vehicleLabel?: string;
}) {
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      content: vehicleLabel
        ? `🐷🔧 ¡Listo para trabajar en el **${vehicleLabel}**! Pregúntame el procedimiento y te digo qué dados y herramienta agarrar para no dar vueltas.`
        : "🐷🔧 Pregúntame cualquier procedimiento de taller: medidas de dados, pasos y torque.",
    },
  ]);
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const ask = api.admin.askAssistant.useMutation();

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, ask.isPending]);

  const submit = (text: string) => {
    const question = text.trim();
    if (!question || ask.isPending) return;
    const history = messages.filter((m) => m.content);
    setMessages((p) => [...p, { role: "user", content: question }]);
    setInput("");
    ask.mutate(
      { question, vehicleId, history },
      {
        onSuccess: (res) => {
          setMessages((p) => [...p, { role: "assistant", content: res.message }]);
        },
        onError: () => {
          setMessages((p) => [
            ...p,
            { role: "assistant", content: "Tuve un problema técnico. Intenta de nuevo." },
          ]);
        },
      },
    );
  };

  return (
    <div className="flex h-[560px] flex-col rounded-2xl border border-[#dfe4e9] bg-white">
      <div className="flex items-center gap-3 border-b border-[#dfe4e9] p-4">
        <div className="relative h-10 w-10 overflow-hidden rounded-full border border-[#245ac1]/40 bg-[#245ac1]/10">
          <Image src="/Personaje-tocino.webp" alt="Tocino" fill className="object-contain p-1" />
        </div>
        <div>
          <p className="flex items-center gap-1.5 font-semibold text-[#1a1a1a]">
            Tocino <Sparkles className="h-3.5 w-3.5 text-[#245ac1]" />
          </p>
          <p className="text-xs text-[#707985]">Asistente de procedimientos</p>
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm ${
                m.role === "user"
                  ? "bg-[#1c252f] text-white"
                  : "border border-[#dfe4e9] bg-white text-[#2b333b]"
              }`}
            >
              <div className="prose prose-sm max-w-none prose-p:my-1 prose-headings:my-2 prose-headings:text-[#245ac1] prose-strong:text-[#245ac1] prose-ul:my-1.5 prose-ol:my-1.5 prose-li:my-0.5">
                <ReactMarkdown>{m.content}</ReactMarkdown>
              </div>
            </div>
          </div>
        ))}
        {ask.isPending && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-[#dfe4e9] bg-white px-4 py-2.5">
              <Loader2 className="h-4 w-4 animate-spin text-[#245ac1]" />
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-[#dfe4e9] p-4">
        <div className="mb-3 flex flex-wrap gap-2">
          {QUICK.map((q) => (
            <button
              key={q}
              onClick={() => submit(q)}
              disabled={ask.isPending}
              className="rounded-full border border-[#dfe4e9] bg-white px-2.5 py-1 text-xs text-[#5e6670] transition-colors hover:border-[#245ac1]/40 hover:text-[#245ac1] disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(input);
          }}
          className="flex gap-2"
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ej: ¿qué dados ocupo para la bomba de agua?"
            disabled={ask.isPending}
            className="border-[#dfe4e9] bg-white text-[#1a1a1a] placeholder:text-[#9aa3ad] focus-visible:ring-[#245ac1]"
          />
          <Button
            type="submit"
            disabled={ask.isPending || !input.trim()}
            className="shrink-0 rounded-full bg-[#1c252f] text-white hover:bg-[#245ac1]"
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}
