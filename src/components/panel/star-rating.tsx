"use client";

import { Star } from "lucide-react";
import { cn } from "~/lib/utils";

/** Calificación de 1 a 5 estrellas; editable si recibe `onChange`. */
export function StarRating({
  value,
  onChange,
  size = "md",
}: {
  value: number | null;
  onChange?: (value: number | null) => void;
  size?: "sm" | "md";
}) {
  const dimension = size === "sm" ? "h-3.5 w-3.5" : "h-6 w-6";
  return (
    <div className="inline-flex items-center gap-0.5" role={onChange ? "radiogroup" : "img"} aria-label={value ? `${value} de 5 estrellas` : "Sin calificación"}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = value != null && n <= value;
        const star = <Star className={cn(dimension, filled ? "fill-[#245ac1] text-[#245ac1]" : "text-[#cdd3da]")} />;
        return onChange ? (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} estrellas`}
            onClick={() => onChange(value === n ? null : n)}
            className="rounded p-0.5 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#245ac1]"
          >
            {star}
          </button>
        ) : (
          <span key={n}>{star}</span>
        );
      })}
    </div>
  );
}
