import Image from "next/image";
import Link from "next/link";
import type { Prisma } from "@prisma/client";

import { db } from "~/server/db";

const PAGE_SIZE = 50;

export default async function AdminCatalogPage({ searchParams }: {
  searchParams: Promise<{ marca?: string; q?: string; pagina?: string; cobertura?: string }>;
}) {
  const params = await searchParams;
  const selectedSlug = params.marca?.trim() ?? "";
  const query = params.q?.trim().slice(0, 80) ?? "";
  const requestedPage = Number.parseInt(params.pagina ?? "1", 10);
  const page = Number.isFinite(requestedPage) ? Math.max(1, requestedPage) : 1;
  const showAll = params.cobertura === "todos";

  const [makes, modelCount, coveredModelCount, coveredByMake, variantCount, specificationCount, documentCount] = await Promise.all([
    db.catalogMake.findMany({
      orderBy: { name: "asc" },
      include: { images: { where: { kind: "LOGO", status: "PUBLISHED", blobUrl: { not: null } }, take: 1 }, _count: { select: { models: true } } },
    }),
    db.catalogModel.count(),
    db.catalogModel.count({ where: { variants: { some: { specs: { some: { status: { not: "ARCHIVED" } } } } } } }),
    db.catalogModel.groupBy({ by: ["makeId"], where: { variants: { some: { specs: { some: { status: { not: "ARCHIVED" } } } } } }, _count: { _all: true } }),
    db.catalogVariant.count(), db.catalogSpecification.count({ where: { status: { not: "ARCHIVED" } } }), db.catalogDocument.count(),
  ]);
  const coveredCounts = new Map(coveredByMake.map(item => [item.makeId, item._count._all]));
  const selectedMake = makes.find(make => make.slug === selectedSlug);
  const where: Prisma.CatalogModelWhereInput = {
    ...(selectedMake ? { makeId: selectedMake.id } : {}),
    ...(!showAll ? { variants: { some: { specs: { some: { status: { not: "ARCHIVED" } } } } } } : {}),
    ...(query ? { OR: [
      { name: { contains: query, mode: "insensitive" } },
      { make: { name: { contains: query, mode: "insensitive" } } },
    ] } : {}),
  };
  const showModels = !!selectedMake || !!query;
  const [total, models] = showModels ? await Promise.all([
    db.catalogModel.count({ where }),
    db.catalogModel.findMany({
      where, orderBy: [{ make: { name: "asc" } }, { name: "asc" }],
      skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      select: { id: true, name: true, slug: true, category: true, active: true, make: { select: { name: true } }, _count: { select: { variants: true, generations: true } } },
    }),
  ]) : [0, []];
  const href = (nextPage: number, all = showAll) => `/admin/catalogo?${new URLSearchParams({ ...(selectedMake ? { marca: selectedMake.slug } : {}), ...(query ? { q: query } : {}), ...(all ? { cobertura: "todos" } : {}), pagina: String(nextPage) })}`;

  return <div className="space-y-8">
    <header className="border-b border-[#dfe4e9] pb-6">
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.11em] text-[#245ac1]">Base de vehículos · desarrollo</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">Marcas y modelos</h1>
      <p className="mt-2 text-sm text-[#5e6670]">Los nombres de vPIC son un índice. La cobertura técnica disponible procede de EPA y se concentra en algunos modelos de EE. UU.; todavía no hay manuales ni diagramas.</p>
    </header>
    <div className="grid gap-3 sm:grid-cols-4">
      {[["Marcas", makes.length], ["Modelos con datos", coveredModelCount], ["Variantes US", variantCount], ["Especificaciones", specificationCount]].map(([label, value]) => <div key={label} className="rounded-xl border border-[#dfe4e9] bg-white p-4"><p className="text-xs text-[#5e6670]">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p></div>)}
    </div>
    <p className="text-sm text-[#5e6670]">Índice: {modelCount} modelos · Documentos y diagramas: {documentCount}</p>
    <form action="/admin/catalogo" className="flex gap-2">
      {selectedMake && <input type="hidden" name="marca" value={selectedMake.slug} />}
      {showAll && <input type="hidden" name="cobertura" value="todos" />}
      <input name="q" defaultValue={query} placeholder="Buscar modelo o marca" className="min-w-0 flex-1 rounded-xl border border-[#cdd3da] bg-white px-4 py-3 text-sm" />
      <button type="submit" className="rounded-xl bg-[#1c252f] px-5 py-3 text-sm font-semibold text-white">Buscar</button>
      {(query || selectedMake) && <Link href="/admin/catalogo" className="rounded-xl border border-[#cdd3da] px-4 py-3 text-sm">Limpiar</Link>}
    </form>
    <section>
      <h2 className="mb-4 text-lg font-semibold">Marcas</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">{makes.map(make => <Link key={make.id} href={`/admin/catalogo?marca=${encodeURIComponent(make.slug)}`} className={`flex min-h-32 flex-col items-center justify-center rounded-xl border bg-white p-3 text-center hover:border-[#245ac1] ${selectedMake?.id === make.id ? "border-[#245ac1]" : "border-[#dfe4e9]"}`}>
        {make.images[0]?.blobUrl ? <Image src={make.images[0].blobUrl} alt={`Logo de ${make.name}`} width={70} height={52} className="h-12 w-20 object-contain" unoptimized /> : <span className="flex h-12 items-center text-xs text-[#8b929c]">Sin logo</span>}
        <span className="mt-2 text-xs font-semibold">{make.name}</span><span className="text-[11px] text-[#727b86]">{coveredCounts.get(make.id) ?? 0} con datos · {make._count.models} en índice</span>
      </Link>)}</div>
    </section>
    {showModels && <section className="rounded-xl border border-[#dfe4e9] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e9edf0] px-5 py-4"><h2 className="font-semibold">{selectedMake?.name ?? "Resultados"} <span className="ml-2 text-sm font-normal text-[#5e6670]">{total} {showAll ? "en índice" : "con datos"}</span></h2><div className="flex gap-3 text-xs font-semibold"><Link href={href(1, false)} className={!showAll ? "text-[#245ac1] underline" : "text-[#5e6670]"}>Con datos</Link><Link href={href(1, true)} className={showAll ? "text-[#245ac1] underline" : "text-[#5e6670]"}>Todo el índice</Link></div></div>
      {models.length ? <div className="divide-y divide-[#edf0f2]">{models.map(model => <div key={model.id} className="grid gap-2 px-5 py-3 text-sm sm:grid-cols-[1fr_auto] sm:items-center">
        <div><span className="font-semibold">{model.make.name} {model.name}</span><span className="ml-2 text-xs text-[#7a8490]">{model.category} · {model.slug}</span>{!model.active && <span className="ml-2 text-xs text-amber-700">Inactivo</span>}</div>
        <div className="flex items-center gap-4 text-xs text-[#5e6670]"><span>{model._count.variants ? `${model._count.variants} variantes` : "Solo nombre"}</span><Link href={`/admin/catalogo/modelo/${model.id}`} className="font-semibold text-[#245ac1] hover:underline">Ver datos →</Link></div>
      </div>)}</div> : <p className="p-5 text-sm text-[#5e6670]">No hay modelos con ese filtro.</p>}
      {total > PAGE_SIZE && <div className="flex justify-between border-t border-[#e9edf0] px-5 py-4 text-sm"><span>Página {page} de {Math.ceil(total / PAGE_SIZE)}</span><div className="flex gap-4">{page > 1 && <Link href={href(page - 1)} className="text-[#245ac1]">Anterior</Link>}{page * PAGE_SIZE < total && <Link href={href(page + 1)} className="text-[#245ac1]">Siguiente</Link>}</div></div>}
    </section>}
  </div>;
}
