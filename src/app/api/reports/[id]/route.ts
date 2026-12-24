import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { getWorkshopAccess } from "~/server/workshop";
import { renderVehiclePdf, type ReportSnapshot } from "~/server/vehicle-report";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  const record = await db.customerNotification.findUnique({
    where: { id },
    include: { vehicle: { select: { workshopId: true } } },
  });

  // Acceso: enlace con token (cliente) o dueño del taller al que pertenece el documento.
  const tokenOk = !!record && !!token && token.length === 64 && token === record.documentToken;
  let ownerOk = false;
  if (record && !tokenOk) {
    const access = await getWorkshopAccess();
    ownerOk = access.state === "active" && access.workshop.id === record.vehicle.workshopId;
  }
  if (!record || !(tokenOk || ownerOk)) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  const bytes = await renderVehiclePdf(record.snapshot as ReportSnapshot);
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${record.kind.toLowerCase()}-${record.id}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
