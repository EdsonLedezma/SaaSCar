import { NextResponse } from "next/server";
import { z } from "zod";

import { db } from "~/server/db";
import { hashPassword } from "~/server/password";

const schema = z.object({
  name: z.string().trim().min(2, "Escribe tu nombre").max(80),
  workshopName: z.string().trim().min(2, "Escribe el nombre de tu taller").max(80),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().toLowerCase().email("Correo inválido").max(120),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres").max(100),
});

/**
 * Crea la cuenta del dueño y su taller en estado `incomplete`.
 * El panel permanece bloqueado hasta que Stripe confirme el pago (webhook).
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Solicitud inválida" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
      { status: 400 },
    );
  }
  const { name, workshopName, phone, email, password } = parsed.data;

  if (await db.user.findUnique({ where: { email }, select: { id: true } })) {
    return NextResponse.json(
      { ok: false, error: "Ya existe una cuenta con ese correo. Inicia sesión." },
      { status: 409 },
    );
  }

  try {
    await db.workshop.create({
      data: {
        name: workshopName,
        phone: phone || null,
        users: {
          create: { name, email, phone: phone || null, password: hashPassword(password), role: "OWNER" },
        },
      },
    });
  } catch (error) {
    console.error("Error creando taller", error);
    return NextResponse.json({ ok: false, error: "No se pudo crear la cuenta" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
