import Link from "next/link";
import { redirect } from "next/navigation";

import { CatalogCheckoutButton } from "~/components/catalog/catalog-checkout-button";
import { env } from "~/env";
import { db } from "~/server/db";
import { getWorkshopAccess, hasActiveSubscription } from "~/server/workshop";

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ pago?: string; q?: string }> }) {
  const { pago, q } = await searchParams;
  const access = await getWorkshopAccess();
  if (access.state === "anonymous") return <main className="min-h-screen bg-[#f6f7f8] px-5 py-20 text-[#141b26]"><div className="mx-auto max-w-3xl">
    <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#8a6145]">Biblioteca técnica</p>
    <h1 className="mt-3 text-4xl font-semibold">Catálogo de vehículos</h1>
    <p className="mt-4 text-[#566272]">Consulta de pago independiente del control del taller. La cobertura técnica crece a medida que verificamos nuevas fuentes.</p>
    <div className="mt-8 flex gap-4 text-sm font-semibold"><Link href="/registro?producto=catalogo" className="rounded-lg bg-[#141b26] px-5 py-3 text-white">Crear cuenta</Link><Link href="/login" className="rounded-lg border border-[#cdd3da] px-5 py-3">Iniciar sesión</Link></div>
  </div></main>;
  if (access.state === "no-workshop") redirect("/registro?producto=catalogo");

  const entitlement = await db.catalogSubscription.findUnique({ where: { workshopId: access.workshop.id } });
  const allowed = access.isAdmin || !!entitlement && hasActiveSubscription(entitlement.status);

  const makes = allowed ? await db.catalogMake.findMany({
    where: { active: true, models: { some: { active: true, variants: { some: { specs: { some: { status: { not: "ARCHIVED" } } } } } } } },
    orderBy: { name: "asc" },
    include: { models: { where: { active: true, variants: { some: { specs: { some: { status: { not: "ARCHIVED" } } } } } }, orderBy: { name: "asc" } } },
  }) : [];
  const query = q?.trim().slice(0, 80) ?? "";
  const results = allowed && query ? await db.catalogModel.findMany({
    where: { active: true, variants: { some: { specs: { some: { status: { not: "ARCHIVED" } } } } }, OR: [
      { name: { contains: query, mode: "insensitive" } },
      { make: { name: { contains: query, mode: "insensitive" } } },
    ] },
    include: { make: { select: { name: true } } },
    orderBy: [{ name: "asc" }], take: 100,
  }) : [];

  return <main className="min-h-screen bg-[#f6f7f8] px-5 py-12 text-[#141b26]">
    <div className="mx-auto max-w-5xl">
      <Link href="/panel" className="text-sm text-[#566272]">← Volver al panel</Link>
      <p className="mt-10 text-xs font-semibold uppercase tracking-[0.25em] text-[#8a6145]">Biblioteca técnica</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">Catálogo de vehículos</h1>
      <p className="mt-3 max-w-2xl text-[#566272]">Una suscripción independiente del control de tu taller. Estamos incorporando marcas y modelos; los procedimientos y diagramas se publicarán conforme se verifiquen sus fuentes.</p>

      {!allowed ? <section className="mt-9 rounded-2xl border border-[#dfe4e9] bg-white p-8">
        <h2 className="text-xl font-semibold">Acceso al catálogo</h2>
        <p className="my-4 text-sm text-[#566272]">Tu plan del taller sigue funcionando por separado. El catálogo requiere su propia suscripción.</p>
        {pago === "exitoso" && <p className="mb-4 text-sm text-[#8a6145]">Pago recibido. Estamos esperando la confirmación de Stripe; actualiza esta página en unos momentos.</p>}
        {env.STRIPE_CATALOG_PRICE_ID ? <CatalogCheckoutButton /> : <p className="text-sm text-[#8a6145]">La contratación estará disponible cuando se configure el precio del catálogo.</p>}
      </section> : <section className="mt-9">
        <p className="mb-5 text-sm text-[#566272]">{makes.length} marcas con datos de EPA para EE. UU. La cobertura de reparación, manuales y diagramas sigue pendiente.</p>
        <form action="/catalogo" className="mb-6 flex gap-2">
          <input name="q" defaultValue={query} placeholder="Buscar marca o modelo" className="min-w-0 flex-1 rounded-lg border border-[#dfe4e9] bg-white px-4 py-3" />
          <button type="submit" className="rounded-lg bg-[#141b26] px-5 py-3 text-white">Buscar</button>
        </form>
        {query ? <div className="rounded-2xl border border-[#dfe4e9] bg-white p-6">
          <h2 className="mb-4 font-semibold">{results.length} resultados{results.length === 100 ? " (primeros 100)" : ""}</h2>
          <ul className="grid gap-2 md:grid-cols-2">{results.map(model => <li key={model.id} className="border-b border-[#edf0f2] py-2 text-sm"><Link href={`/catalogo/modelo/${model.id}`} className="hover:underline">{model.make.name} · {model.name}</Link></li>)}</ul>
        </div> : <div className="grid gap-4 md:grid-cols-2">
          {makes.map(make => <article key={make.id} className="rounded-2xl border border-[#dfe4e9] bg-white p-6">
            <h2 className="text-xl font-semibold">{make.name}</h2>
            <p className="mt-1 text-sm text-[#566272]">{make.models.length} modelos con especificaciones</p>
            <div className="mt-4 flex flex-wrap gap-x-3 gap-y-2 text-sm">{make.models.map(model => <Link key={model.id} href={`/catalogo/modelo/${model.id}`} className="hover:underline">{model.name}</Link>)}</div>
          </article>)}
        </div>}
      </section>}
    </div>
  </main>;
}
