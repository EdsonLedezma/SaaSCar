import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { db } from "~/server/db";
import { getWorkshopAccess, hasActiveSubscription } from "~/server/workshop";

export default async function CatalogModelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await getWorkshopAccess();
  if (access.state === "anonymous") redirect("/login");
  if (access.state === "no-workshop") redirect("/registro?producto=catalogo");
  const subscription = await db.catalogSubscription.findUnique({ where: { workshopId: access.workshop.id } });
  if (!access.isAdmin && (!subscription || !hasActiveSubscription(subscription.status))) redirect("/catalogo");

  const model = await db.catalogModel.findUnique({
    where: { id },
    include: { make: true, variants: {
      orderBy: [{ year: "desc" }, { trim: "asc" }],
      include: { specs: { where: { status: { not: "ARCHIVED" } }, include: { source: { select: { name: true, homepageUrl: true } } } } },
    } },
  });
  if (!model || !model.active) notFound();

  return <main className="min-h-screen bg-[#f6f7f8] px-5 py-12 text-[#141b26]"><div className="mx-auto max-w-4xl">
    <Link href="/catalogo" className="text-sm text-[#566272]">← Catálogo</Link>
    <p className="mt-10 text-xs font-semibold uppercase tracking-[0.25em] text-[#8a6145]">{model.make.name}</p>
    <h1 className="mt-2 text-4xl font-semibold">{model.name}</h1>
    <p className="mt-3 text-sm text-[#566272]">{model.variants.length} configuraciones verificables en el catálogo. Los valores EPA corresponden al mercado de Estados Unidos.</p>
    {model.variants.length === 0 ? <p className="mt-9 rounded-2xl border border-[#dfe4e9] bg-white p-6">Aún no hay especificaciones técnicas de este modelo.</p> :
      <div className="mt-9 space-y-4">{model.variants.map(variant => <section key={variant.id} className="rounded-2xl border border-[#dfe4e9] bg-white p-6">
        <h2 className="text-lg font-semibold">{variant.year} · {variant.marketCode} · {variant.trim ?? "Versión no especificada"}</h2>
        <p className="mt-1 text-sm text-[#566272]">{[variant.transmission, variant.drivetrain].filter(Boolean).join(" · ")}</p>
        {variant.specs.length > 0 && <dl className="mt-5 grid gap-3 sm:grid-cols-2">{variant.specs.map(spec => <div key={spec.id} className="border-t border-[#edf0f2] pt-3 text-sm">
          <dt className="text-[#566272]">{spec.key.replaceAll("_", " ")}</dt>
          <dd className="font-medium">{spec.value} {spec.unit ?? ""}</dd>
          <dd className="text-xs text-[#7b8490]">Fuente: <a href={spec.source.homepageUrl} target="_blank" rel="noreferrer" className="underline">{spec.source.name}</a>{spec.status === "DRAFT" ? " · dato importado sin revisión técnica" : ""}</dd>
        </div>)}</dl>}
      </section>)}</div>}
  </div></main>;
}
