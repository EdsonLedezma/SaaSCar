import { NextResponse } from "next/server";
import { z } from "zod";

import { db } from "~/server/db";
import { VIEW_AS_COOKIE, getAdminUserId } from "~/server/workshop";

export const runtime = "nodejs";

const schema = z.object({ workshopId: z.string().min(1).nullable() });

/**
 * Un administrador entra al panel de otro taller en solo lectura (`workshopId`)
 * o vuelve a su propio taller (`null`). La cookie solo se respeta para sesiones ADMIN.
 */
export async function POST(request: Request) {
  if (!(await getAdminUserId())) {
    return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Solicitud inválida" }, { status: 400 });
  }
  const { workshopId } = parsed.data;

  const response = NextResponse.json({ ok: true });
  if (workshopId === null) {
    response.cookies.set(VIEW_AS_COOKIE, "", { path: "/", maxAge: 0 });
    return response;
  }
  if (!(await db.workshop.findUnique({ where: { id: workshopId }, select: { id: true } }))) {
    return NextResponse.json({ ok: false, error: "Taller no encontrado" }, { status: 404 });
  }
  response.cookies.set(VIEW_AS_COOKIE, workshopId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 4,
  });
  return response;
}
