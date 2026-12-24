import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { getWorkshopAccess } from "~/server/workshop";
import { makeReportSnapshot, renderVehiclePdf, type ReportSnapshot } from "~/server/vehicle-report";

export const runtime = "nodejs";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await getWorkshopAccess();
  if (access.state !== "active") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const { id } = await params;
  const kind = new URL(request.url).searchParams.get("kind");
  if (kind !== "REPORT" && kind !== "QUOTE" && kind !== "STATUS") {
    return NextResponse.json({ error: "Tipo inválido" }, { status: 400 });
  }
  const vehicle = await db.vehicle.findFirst({
    where: { id, workshopId: access.workshop.id },
    include: { parts: true, notes: true, images: true },
  });
  if (!vehicle) return NextResponse.json({ error: "Vehículo no encontrado" }, { status: 404 });
  const snapshot: ReportSnapshot = makeReportSnapshot(vehicle, kind, access.workshop.name);
  const pdf = await renderVehiclePdf(snapshot);
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${kind.toLowerCase()}-${id}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
