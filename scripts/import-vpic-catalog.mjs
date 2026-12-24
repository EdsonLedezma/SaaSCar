// Uso: node --env-file=.env scripts/import-vpic-catalog.mjs --write
// Sin --write consulta la API y muestra conteos, sin modificar PostgreSQL.
import { PrismaClient } from "@prisma/client";

const API = "https://vpic.nhtsa.dot.gov/api/vehicles";
const DEFAULT_MAKES = [
  "TOYOTA", "NISSAN", "HONDA", "FORD", "CHEVROLET", "VOLKSWAGEN",
  "MAZDA", "KIA", "HYUNDAI", "BMW", "MERCEDES-BENZ", "AUDI",
  "JEEP", "DODGE", "RENAULT", "SUZUKI",
];
const write = process.argv.includes("--write");
const names = (process.argv.find(arg => arg.startsWith("--makes="))?.slice(8).split(",") ?? DEFAULT_MAKES)
  .map(name => name.trim().toUpperCase()).filter(Boolean);

function slug(name) {
  return name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function getJson(path) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(`${API}/${path}`, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = await response.json();
      if (!Array.isArray(result.Results)) throw new Error("Respuesta vPIC inválida");
      return result.Results;
    } catch (error) {
      lastError = error;
      await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
  throw lastError;
}

const db = write ? new PrismaClient() : null;
let run;
try {
  const allMakes = await getJson("GetAllMakes?format=json");
  const selected = names.map(name => {
    const matches = allMakes.filter(item => item.Make_Name?.toUpperCase() === name);
    if (matches.length !== 1) throw new Error(`Marca ${name}: se esperó un ID exacto y llegaron ${matches.length}`);
    return matches[0];
  });

  let source;
  if (db) {
    source = await db.catalogSource.upsert({
      where: { key: "nhtsa-vpic" },
      create: {
        key: "nhtsa-vpic", name: "NHTSA vPIC", homepageUrl: "https://vpic.nhtsa.dot.gov/",
        termsUrl: "https://vpic.nhtsa.dot.gov/api/Home/Index/FAQ", reusePolicy: "OPEN_REUSE",
        licenseNote: "API pública de NHTSA; cobertura centrada en vehículos de EE. UU.", reviewedAt: new Date(),
      },
      update: {},
    });
    run = await db.catalogImportRun.create({ data: { sourceId: source.id } });
  }

  let modelCount = 0;
  for (const item of selected) {
    const externalMakeId = String(item.Make_ID);
    const models = await getJson(`GetModelsForMakeId/${item.Make_ID}?format=json`);
    const validModels = models.filter(model => model.Model_ID && model.Model_Name?.trim() && model.Make_ID === item.Make_ID);
    modelCount += validModels.length;
    console.log(`${item.Make_Name}: ${validModels.length} modelos`);
    if (!db) continue;

    let make = (await db.catalogMakeExternalId.findUnique({
      where: { sourceId_externalId: { sourceId: source.id, externalId: externalMakeId } },
      include: { make: true },
    }))?.make;
    make ??= await db.catalogMake.upsert({
      where: { slug: slug(item.Make_Name) },
      create: { name: item.Make_Name, slug: slug(item.Make_Name) }, update: {},
    });
    await db.catalogMakeExternalId.upsert({
      where: { sourceId_externalId: { sourceId: source.id, externalId: externalMakeId } },
      create: { sourceId: source.id, externalId: externalMakeId, makeId: make.id }, update: {},
    });

    const existingModels = await db.catalogModel.findMany({ where: { makeId: make.id } });
    const existingIds = await db.catalogModelExternalId.findMany({
      where: { sourceId: source.id, externalId: { in: validModels.map(model => String(model.Model_ID)) } },
      select: { externalId: true },
    });
    const knownIds = new Set(existingIds.map(row => row.externalId));
    const usedSlugs = new Map(existingModels.map(row => [row.slug, row.name]));
    const pending = [];
    for (const model of validModels) {
      const externalId = String(model.Model_ID);
      if (knownIds.has(externalId)) continue;
      const name = model.Model_Name.trim();
      const base = slug(name) || `model-${externalId}`;
      const modelSlug = usedSlugs.has(base) && usedSlugs.get(base) !== name ? `${base}-${externalId}` : base;
      usedSlugs.set(modelSlug, name);
      pending.push({ externalId, name, slug: modelSlug });
    }
    await db.catalogModel.createMany({
      data: pending.map(model => ({ makeId: make.id, name: model.name, slug: model.slug })),
      skipDuplicates: true,
    });
    const canonical = await db.catalogModel.findMany({
      where: { makeId: make.id, slug: { in: pending.map(model => model.slug) } }, select: { id: true, slug: true },
    });
    const bySlug = new Map(canonical.map(model => [model.slug, model.id]));
    await db.catalogModelExternalId.createMany({
      data: pending.map(model => ({ sourceId: source.id, externalId: model.externalId, modelId: bySlug.get(model.slug) }))
        .filter(model => model.modelId),
      skipDuplicates: true,
    });
    await new Promise(resolve => setTimeout(resolve, 350));
  }

  if (db) await db.catalogImportRun.update({
    where: { id: run.id }, data: { status: "SUCCEEDED", finishedAt: new Date(), counts: { makes: selected.length, models: modelCount } },
  });
  console.log(`${write ? "Importados" : "Disponibles"}: ${selected.length} marcas, ${modelCount} modelos`);
} catch (error) {
  if (db && run) await db.catalogImportRun.update({
    where: { id: run.id }, data: { status: "FAILED", finishedAt: new Date(), error: String(error) },
  });
  console.error(error);
  process.exitCode = 1;
} finally {
  await db?.$disconnect();
}
