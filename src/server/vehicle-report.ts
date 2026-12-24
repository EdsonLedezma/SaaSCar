import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export type ReportSnapshot = {
  kind: "REPORT" | "QUOTE" | "STATUS";
  workshop?: string;
  createdAt: string;
  vehicle: string;
  plate: string;
  owner: string;
  mileage: string;
  status: string;
  requested: string;
  diagnosis: string;
  notes: { date: string; content: string }[];
  parts: { name: string; quantity: number; unitCost: number; unitPrice: number | null }[];
  images: { url: string; caption: string | null }[];
  laborCost: number;
};

export function makeReportSnapshot(v: {
  make: string; model: string; year: number | null; plate: string | null;
  ownerName: string | null; mileage: number | null; status: string;
  workRequested: string | null; diagnosis: string | null; laborCost: number;
  notes: { createdAt: Date; content: string }[];
  parts: { name: string; quantity: number; unitCost: number; unitPrice: number | null }[];
  images: { url: string; caption: string | null }[];
}, kind: ReportSnapshot["kind"], workshop?: string): ReportSnapshot {
  return {
    kind, workshop, createdAt: new Date().toISOString(),
    vehicle: `${v.make} ${v.model} ${v.year ?? ""}`.trim(),
    plate: v.plate ?? "No registrada", owner: v.ownerName ?? "Cliente",
    mileage: v.mileage == null ? "No registrado" : `${v.mileage.toLocaleString("es-MX")} km`,
    status: v.status, requested: v.workRequested ?? "No registrado",
    diagnosis: v.diagnosis ?? "Pendiente",
    notes: v.notes.map((n) => ({ date: n.createdAt.toISOString(), content: n.content })),
    parts: v.parts.map((p) => ({ name: p.name, quantity: p.quantity, unitCost: p.unitCost, unitPrice: p.unitPrice })),
    images: v.images.map((i) => ({ url: i.url, caption: i.caption })),
    laborCost: v.laborCost,
  };
}

export async function renderVehiclePdf(data: ReportSnapshot): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const width = 595; let page = doc.addPage([width, 842]); let y = 790;
  const line = (value: string, weight = false, size = 10) => {
    const font = weight ? bold : regular;
    const safe = value.replace(/[\r\n\t]+/g, " ").replace(/[^\u0020-\u00ff]/g, "?");
    const words = safe.split(/\s+/); let row = "";
    const draw = (s: string) => {
      if (y < 55) { page = doc.addPage([width, 842]); y = 790; }
      page.drawText(s, { x: 46, y, size, font, color: rgb(0.12, 0.13, 0.15) }); y -= size + 7;
    };
    for (const word of words) {
      const next = row ? `${row} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) > 500 && row) { draw(row); row = word; }
      else row = next;
    }
    if (row) draw(row);
  };
  const money = (v: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(v);
  line((data.workshop ?? "TALLER MECÁNICO").toUpperCase(), true, 19); y -= 8;
  line(data.kind === "QUOTE" ? "COTIZACIÓN" : data.kind === "STATUS" ? "AVISO DE ESTADO" : "REPORTE DEL VEHÍCULO", true, 15);
  line(`Fecha: ${new Date(data.createdAt).toLocaleString("es-MX", { timeZone: "America/Mexico_City" })}`); y -= 9;
  line(`Cliente: ${data.owner}`); line(`Vehículo: ${data.vehicle}`);
  line(`Placas: ${data.plate}  |  Kilometraje: ${data.mileage}`);
  line(`Estado: ${data.status}`); y -= 12;
  line("TRABAJO SOLICITADO", true, 12); line(data.requested); y -= 8;
  line("DIAGNÓSTICO", true, 12); line(data.diagnosis); y -= 8;
  if (data.kind !== "STATUS") {
    line("REFACCIONES", true, 12);
    if (!data.parts.length) line("Sin refacciones registradas.");
    for (const p of data.parts) line(`${p.quantity} x ${p.name}   ${money((p.unitPrice ?? p.unitCost) * p.quantity)}`);
    const partsTotal = data.parts.reduce((sum, p) => sum + (p.unitPrice ?? p.unitCost) * p.quantity, 0);
    y -= 7; line(`Refacciones: ${money(partsTotal)}`, true);
    line(`Mano de obra: ${money(data.laborCost)}`, true);
    line(`Total estimado: ${money(partsTotal + data.laborCost)}`, true, 12);
  }
  if (data.kind === "REPORT" && data.notes.length) {
    y -= 12; line("NOTAS DE TRABAJO", true, 12);
    for (const n of data.notes) line(`${new Date(n.date).toLocaleDateString("es-MX")}: ${n.content}`);
  }
  if (data.kind === "REPORT" && data.images.length) {
    for (const image of data.images.slice(0, 12)) {
      try {
        const parsed = new URL(image.url);
        if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".public.blob.vercel-storage.com")) continue;
        const response = await fetch(image.url, { signal: AbortSignal.timeout(5000) });
        if (!response.ok || Number(response.headers.get("content-length") ?? 0) > 8_000_000) continue;
        const bytes = await response.arrayBuffer();
        if (bytes.byteLength > 8_000_000) continue;
        const embedded = response.headers.get("content-type")?.startsWith("image/jpeg") ? await doc.embedJpg(bytes)
          : response.headers.get("content-type")?.startsWith("image/png") ? await doc.embedPng(bytes) : null;
        if (!embedded) continue;
        if (y < 290) { page = doc.addPage([width, 842]); y = 790; }
        line(image.caption || "Fotografía del vehículo", true);
        const size = embedded.scale(Math.min(500 / embedded.width, 220 / embedded.height));
        page.drawImage(embedded, { x: 46, y: y - size.height, width: size.width, height: size.height });
        y -= size.height + 18;
      } catch { /* Una imagen no debe impedir la descarga del reporte. */ }
    }
  }
  y -= 16; line("Documento informativo generado por el taller. Los importes están sujetos a confirmación.", false, 8);
  return doc.save();
}
