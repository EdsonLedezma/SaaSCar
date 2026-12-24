import Link from "next/link";
import { notFound } from "next/navigation";

import { db } from "~/server/db";

const PAGE_SIZE = 30;
const labels: Record<string, string> = {
  displacement_l: "Cilindrada", cylinders: "Cilindros", fuel_type: "Combustible",
  epa_class: "Clasificación EPA", epa_city_mpg: "Consumo ciudad (EPA)",
  epa_highway_mpg: "Consumo carretera (EPA)", epa_combined_mpg: "Consumo combinado (EPA)",
};

export default async function AdminCatalogModelPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pagina?: string }>;
}) {
  const { id } = await params;
  const { pagina } = await searchParams;
  const parsed = Number.parseInt(pagina ?? "1", 10);
  const page = Number.isFinite(parsed) ? Math.max(1, parsed) : 1;
  const model = await db.catalogModel.findUnique({
    where: { id },
    include: { make: true, externalIds: { include: { source: true } }, _count: { select: { variants: true, generations: true } } },
  });
  if (!model) notFound();

  const variants = await db.catalogVariant.findMany({
    where: { modelId: id },
    orderBy: [{ year: "desc" }, { code: "asc" }],
    skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
    include: {
      specs: { where: { status: { not: "ARCHIVED" } }, orderBy: [{ system: "asc" }, { key: "asc" }], include: { source: true } },
      externalIds: { include: { source: true } },
      fitments: { include: { document: { select: { id: true, title: true, kind: true, status: true, sourceUrl: true } } } },
    },
  });
  const totalPages = Math.ceil(model._count.variants / PAGE_SIZE);

  return <div className="mx-auto max-w-5xl space-y-7">
    <Link href={`/admin/catalogo?marca=${encodeURIComponent(model.make.slug)}`} className="text-sm text-[#245ac1]">← {model.make.name}</Link>
    <header className="border-b border-[#dfe4e9] pb-6">
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.11em] text-[#245ac1]">Ficha del catálogo · {model.make.name}</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight">{model.name}</h1>
      <p className="mt-3 text-sm text-[#5e6670]">{model._count.variants} variantes · {model.category} · {model._count.generations} generaciones</p>
      <p className="mt-2 text-sm text-[#5e6670]">Los valores disponibles son estimaciones EPA para EE. UU. No equivalen a datos de reparación ni a la versión mexicana.</p>
    </header>
    {model.externalIds.length > 0 && <section className="rounded-xl border border-[#dfe4e9] bg-white p-5 text-sm">
      <h2 className="mb-2 font-semibold">Identificadores del modelo</h2>
      {model.externalIds.map(item => <p key={`${item.sourceId}-${item.externalId}`} className="text-[#5e6670]">{item.source.name}: {item.externalId}</p>)}
    </section>}
    {variants.length === 0 ? <section className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
      Este modelo solo tiene un nombre en el índice vPIC. Todavía no hay variantes, especificaciones, manuales ni diagramas vinculados.
    </section> : <div className="space-y-4">{variants.map(variant => <section key={variant.id} className="rounded-xl border border-[#dfe4e9] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="text-lg font-semibold">{variant.year} · {variant.marketCode} · {variant.trim || "Configuración sin nombre comercial"}</h2>
          <p className="mt-1 text-sm text-[#5e6670]">{[variant.transmission, variant.drivetrain, variant.bodyStyle].filter(Boolean).join(" · ")}</p></div>
        <span className="rounded-full bg-[#edf3fc] px-3 py-1 text-xs font-semibold text-[#245ac1]">{variant.specs.length} datos</span>
      </div>
      {variant.specs.length ? <dl className="mt-5 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">{variant.specs.map(spec => <div key={spec.id} className="border-t border-[#edf0f2] pt-3 text-sm">
        <dt className="text-[#5e6670]">{labels[spec.key] ?? spec.key.replaceAll("_", " ")}</dt>
        <dd className="mt-1 font-medium">{spec.value} {spec.unit ?? ""}</dd>
        <dd className="mt-1 text-xs text-[#7b8490]">{spec.source.name} · {spec.status === "DRAFT" ? "Sin revisión técnica" : "Revisado"}</dd>
      </div>)}</dl> : <p className="mt-4 text-sm text-[#8a6145]">Sin especificaciones vinculadas.</p>}
      {variant.externalIds.length > 0 && <div className="mt-5 border-t border-[#edf0f2] pt-3 text-xs text-[#5e6670]">Fuente: {variant.externalIds.map(item => item.sourceUrl ? <a key={`${item.sourceId}-${item.externalId}`} href={item.sourceUrl} target="_blank" rel="noreferrer" className="mr-3 text-[#245ac1] underline">{item.source.name} #{item.externalId}</a> : <span key={`${item.sourceId}-${item.externalId}`} className="mr-3">{item.source.name} #{item.externalId}</span>)}</div>}
      {variant.fitments.length > 0 && <div className="mt-4 text-sm"><h3 className="font-semibold">Documentos vinculados</h3>{variant.fitments.map(item => <p key={item.documentId}>{item.document.title} · {item.document.kind} · {item.document.status}</p>)}</div>}
    </section>)}</div>}
    {totalPages > 1 && <nav className="flex items-center justify-between text-sm"><span>Página {page} de {totalPages}</span><div className="flex gap-4">{page > 1 && <Link href={`/admin/catalogo/modelo/${id}?pagina=${page - 1}`} className="text-[#245ac1]">Anterior</Link>}{page < totalPages && <Link href={`/admin/catalogo/modelo/${id}?pagina=${page + 1}`} className="text-[#245ac1]">Siguiente</Link>}</div></nav>}
  </div>;
}
