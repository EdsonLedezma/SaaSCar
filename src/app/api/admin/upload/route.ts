import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import crypto from "crypto";

import { env } from "~/env";
import { getWorkshopAccess } from "~/server/workshop";
import { db } from "~/server/db";

export const runtime = "nodejs";

/**
 * Sube una imagen al bucket de Vercel Blob y devuelve la URL pública.
 * Requiere sesión de admin válida y el token BLOB_READ_WRITE_TOKEN.
 */
export async function POST(request: Request) {
  const access = await getWorkshopAccess();
  if (access.state !== "active" || access.viewingAs) {
    return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }
  const workshopId = access.workshop.id;

  if (!env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Falta configurar BLOB_READ_WRITE_TOKEN en las variables de entorno del bucket de Vercel.",
      },
      { status: 500 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "Solicitud inválida" }, { status: 400 });
  }

  const file = formData.get("file");
  const vehicleId = formData.get("vehicleId");
  if (typeof vehicleId !== "string" || !(await db.vehicle.findFirst({ where: { id: vehicleId, workshopId }, select: { id: true } }))) {
    return NextResponse.json({ ok: false, error: "Vehículo inválido" }, { status: 400 });
  }

  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: "No se recibió ningún archivo" },
      { status: 400 },
    );
  }

  const maxBytes = 8 * 1024 * 1024; // 8 MB
  if (file.size > maxBytes) {
    return NextResponse.json(
      { ok: false, error: "La imagen supera el límite de 8 MB" },
      { status: 413 },
    );
  }
  if (file.size === 0 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return NextResponse.json(
      { ok: false, error: "El archivo debe ser una imagen" },
      { status: 415 },
    );
  }

  try {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const blob = await put(`taller/${workshopId}/${vehicleId}/${crypto.randomUUID()}-${safeName}`, file, {
      access: "public",
      token: env.BLOB_READ_WRITE_TOKEN,
    });

    return NextResponse.json({ ok: true, url: blob.url });
  } catch (error) {
    console.error("Error subiendo imagen a Vercel Blob:", error);
    return NextResponse.json(
      { ok: false, error: "No se pudo subir la imagen" },
      { status: 500 },
    );
  }
}
