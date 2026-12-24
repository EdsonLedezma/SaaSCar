import "server-only";

import { db } from "~/server/db";

/**
 * Bitácora de consumo de mensajes por taller (tabla `MessageLog`).
 * Se escribe en cada envío y se actualiza con los estados que reporta sent.dm.
 * Sirve para el panel de administración y, a futuro, para facturar por uso o rankear talleres.
 */

export async function logMessageAttempt(input: {
  workshopId: string;
  notificationId: string;
  kind: string;
  route: "SHARED" | "PROFILE";
  sandbox: boolean;
}) {
  const { workshopId, notificationId, ...rest } = input;
  await db.messageLog.upsert({
    where: { notificationId },
    create: { workshopId, notificationId, ...rest },
    // Un reintento del mismo documento cuenta como intento, no como mensaje nuevo.
    update: { attempts: { increment: 1 }, route: rest.route, sandbox: rest.sandbox },
  });
}

export async function logMessageResult(
  notificationId: string,
  result: { status: string; sentMessageId?: string },
) {
  await db.messageLog.updateMany({
    where: { notificationId },
    data: { status: result.status, ...(result.sentMessageId ? { sentMessageId: result.sentMessageId } : {}) },
  });
}
