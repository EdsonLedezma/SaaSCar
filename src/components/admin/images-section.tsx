"use client";

import { useRef, useState } from "react";
import { ImageIcon, Trash2, Loader2, Upload } from "lucide-react";
import { api } from "~/trpc/react";

interface VImage {
  id: string;
  url: string;
  caption: string | null;
}

export function ImagesSection({ vehicleId, images }: { vehicleId: string; images: VImage[] }) {
  const utils = api.useUtils();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [caption, setCaption] = useState("");

  const invalidate = () => utils.admin.getVehicle.invalidate({ id: vehicleId });

  const addImage = api.admin.addImage.useMutation({ onSuccess: invalidate });
  const deleteImage = api.admin.deleteImage.useMutation({ onSuccess: invalidate });

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError("");
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("vehicleId", vehicleId);
        const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
        const data = (await res.json()) as { ok: boolean; url?: string; error?: string };
        if (data.ok && data.url) {
          await addImage.mutateAsync({ vehicleId, url: data.url, caption: caption.trim() || undefined });
        } else {
          setError(data.error ?? "No se pudo subir la imagen");
        }
      }
    } catch {
      setError("Error al subir. Revisa la configuración del bucket.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <section className="rounded-2xl border border-[#dfe4e9] bg-white p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-semibold text-[#1a1a1a]">
          <ImageIcon className="h-4 w-4 text-[#245ac1]" /> Fotos del vehículo
        </h3>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-[#245ac1] transition-colors hover:bg-[#245ac1]/10 disabled:opacity-50"
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          Subir
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => void handleFiles(e.target.files)}
        />
      </div>

      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      <input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={120} placeholder="Descripción de las próximas fotos (opcional)" className="mb-3 w-full rounded-lg border border-[#dfe4e9] bg-white px-3 py-2 text-sm text-[#1a1a1a] placeholder:text-[#707985]" />

      {images.length > 0 ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {images.map((img) => (
            <div key={img.id} className="group relative aspect-square overflow-hidden rounded-xl border border-[#dfe4e9]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt={img.caption ?? "Foto del vehículo"} className="h-full w-full object-cover" />
              <button
                onClick={() => deleteImage.mutate({ id: img.id })}
                className="absolute right-1.5 top-1.5 rounded-lg bg-black/60 p-1.5 text-white opacity-0 backdrop-blur-sm transition-opacity hover:bg-red-500/80 group-hover:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-[#dfe4e9] py-8 text-[#9aa3ad] transition-colors hover:border-[#245ac1]/40 hover:text-[#245ac1]"
        >
          <ImageIcon className="h-8 w-8" />
          <span className="text-sm">Sube fotos del estado del auto</span>
        </button>
      )}
    </section>
  );
}
