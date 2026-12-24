import "server-only";
import { env } from "~/env";

export type NotificationKind = "REPORT" | "QUOTE" | "STATUS";

export function normalizeMexicanPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (/^\d{10}$/.test(digits)) return `+52${digits}`;
  if (/^52\d{10}$/.test(digits)) return `+${digits}`;
  throw new Error("El teléfono debe tener 10 dígitos mexicanos o formato +52.");
}

export async function sendVehicleMessage(input: {
  id: string; kind: NotificationKind; phone: string; name: string;
  vehicle: string; status: string; documentUrl: string;
  /** Sender Profile del taller en sent.dm; sin él se envía desde el número compartido de la plataforma. */
  profileId?: string | null;
}) {
  const templateId = input.kind === "REPORT" ? env.SENT_TEMPLATE_REPORT_ID
    : input.kind === "QUOTE" ? env.SENT_TEMPLATE_QUOTE_ID : env.SENT_TEMPLATE_STATUS_ID;
  if (!env.SENT_API_KEY || !templateId) throw new Error("Falta configurar la clave o plantilla de sent.dm.");
  const response = await fetch(`${sentBaseUrl()}/v3/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": env.SENT_API_KEY,
      "Idempotency-Key": input.id,
      ...(input.profileId ? { "x-profile-id": input.profileId } : {}),
    },
    body: JSON.stringify({
      to: [input.phone], channel: ["whatsapp"], sandbox: env.SENT_SANDBOX === "true",
      template: { id: templateId, parameters: {
        nombre: input.name, vehiculo: input.vehicle, estado: input.status,
        documento_url: input.documentUrl,
      } },
    }),
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json() as {
    success?: boolean; data?: { recipients?: { message_id?: string }[] };
    error?: { code?: string; message?: string }; meta?: { request_id?: string };
  };
  if (!response.ok || !result.success || !result.data?.recipients?.[0]?.message_id) {
    throw new Error(`${result.error?.code ?? response.status}: ${result.error?.message ?? "Respuesta inválida de sent.dm"}`);
  }
  return { messageId: result.data.recipients[0].message_id, requestId: result.meta?.request_id };
}

const sentBaseUrl = () => (env.SENT_API_URL ?? "https://api.sent.dm").replace(/\/$/, "");

/** SMS sender id que exige Sent: 3–11 caracteres alfanuméricos/espacios con al menos una letra. */
export function makeShortName(workshopName: string): string {
  const base = workshopName
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .trim()
    .toUpperCase()
    .slice(0, 11)
    .trim();
  return base.length >= 3 && /[A-Z]/.test(base) ? base : "TALLER";
}

/**
 * Crea el Sender Profile de un taller con la clave de ORGANIZACIÓN.
 * No se guarda la `api_key` del perfil: los envíos usan la clave de organización + `x-profile-id`.
 * El `Idempotency-Key` evita perfiles duplicados si se reintenta.
 */
export async function createSenderProfile(input: {
  workshopId: string;
  name: string;
  /** ORGANIZATION: el consumo se cobra a tu cuenta. WORKSHOP: el taller paga su propio saldo en Sent. */
  billing: "ORGANIZATION" | "WORKSHOP";
}) {
  if (!env.SENT_API_KEY) throw new Error("Falta configurar SENT_API_KEY (clave de organización de sent.dm).");
  const response = await fetch(`${sentBaseUrl()}/v3/sender-profiles`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": env.SENT_API_KEY,
      "Idempotency-Key": `create-profile-${input.workshopId}`,
    },
    body: JSON.stringify({
      name: input.name.slice(0, 200),
      short_name: makeShortName(input.name),
      description: `Taller ${input.workshopId}`,
      sandbox: env.SENT_SANDBOX === "true",
      billing: { inherit: input.billing === "ORGANIZATION" },
    }),
    signal: AbortSignal.timeout(20000),
  });
  const result = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    data?: { id?: string; channels?: { whatsapp?: { status?: string } | null } };
    error?: { code?: string; message?: string };
  };
  if (!response.ok || !result.success || !result.data?.id) {
    throw new Error(`${result.error?.code ?? response.status}: ${result.error?.message ?? "Respuesta inválida de sent.dm"}`);
  }
  return { profileId: result.data.id, whatsappStatus: result.data.channels?.whatsapp?.status ?? null };
}
