import crypto from "crypto";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { env } from "~/env";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = env.SENT_WEBHOOK_SECRET;
  const id = request.headers.get("x-webhook-id");
  const timestamp = request.headers.get("x-webhook-timestamp");
  const signature = request.headers.get("x-webhook-signature");
  if (!secret || !id || !timestamp || !signature || !/^\d+$/.test(timestamp)) {
    return NextResponse.json({ error: "Firma requerida" }, { status: 401 });
  }
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) {
    return NextResponse.json({ error: "Firma caducada" }, { status: 401 });
  }
  const body = await request.text();
  const rawKey = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  const expected = `v1,${crypto.createHmac("sha256", Buffer.from(rawKey, "base64"))
    .update(`${id}.${timestamp}.${body}`).digest("base64")}`;
  const a = Buffer.from(expected); const b = Buffer.from(signature);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Firma inválida" }, { status: 401 });
  }
  let event: { field?: string; event?: string; timestamp?: string; payload?: {
    message_id?: string; message_status?: string; error_code?: string; error_message?: string;
  } };
  try { event = JSON.parse(body) as typeof event; }
  catch { return NextResponse.json({ error: "JSON inválido" }, { status: 400 }); }
  if (event.field === "message" && event.payload?.message_id && event.payload.message_status) {
    const occurredAt = event.timestamp ? new Date(event.timestamp) : new Date();
    if (Number.isNaN(occurredAt.getTime())) return NextResponse.json({ error: "Fecha inválida" }, { status: 400 });
    await db.customerNotification.updateMany({ where: { sentMessageId: event.payload.message_id,
      OR: [{ lastEventAt: null }, { lastEventAt: { lt: occurredAt } }],
    }, data: {
      status: event.payload.message_status,
      error: event.payload.error_message ?? event.payload.error_code ?? null,
      lastEventAt: occurredAt,
    } });
    // La bitácora de consumo se actualiza por separado: debe sobrevivir aunque el auto (y su notificación) se haya borrado.
    await db.messageLog.updateMany({
      where: {
        sentMessageId: event.payload.message_id,
        OR: [{ lastEventAt: null }, { lastEventAt: { lt: occurredAt } }],
      },
      data: { status: event.payload.message_status, lastEventAt: occurredAt },
    });
  }
  return NextResponse.json({ received: true });
}
