// Uso: node --env-file=.env scripts/import-epa-variants.mjs --write
// Variantes US y consumos EPA de modelos seleccionados; nunca se etiquetan como MX.
import { PrismaClient } from "@prisma/client";

const BASE = "https://www.fueleconomy.gov/ws/rest/vehicle";
const MODELS = [
  ["TOYOTA", "Camry"], ["TOYOTA", "Corolla"], ["TOYOTA", "RAV4"],
  ["NISSAN", "Sentra"], ["NISSAN", "Versa"], ["VOLKSWAGEN", "Jetta"],
];
const YEARS = [2023, 2024, 2025];
const write = process.argv.includes("--write");
const db = write ? new PrismaClient() : null;
const items = value => !value ? [] : Array.isArray(value) ? value : [value];
const slug = value => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function json(path) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(`${BASE}/${path}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(`EPA HTTP ${response.status}: ${path}`);
      return await response.json();
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise(resolve => setTimeout(resolve, (attempt + 1) * 1000));
    }
  }
}

let run;
try {
  let source;
  if (db) {
    source = await db.catalogSource.upsert({
      where: { key: "epa-fueleconomy" },
      create: { key: "epa-fueleconomy", name: "FuelEconomy.gov (EPA/DOE)",
        homepageUrl: "https://www.fueleconomy.gov/feg/ws/index.shtml",
        reusePolicy: "OPEN_REUSE", licenseNote: "Consumos estimados EPA para mercado estadounidense; no son especificaciones de servicio.", reviewedAt: new Date() },
      update: {},
    });
    run = await db.catalogImportRun.create({ data: { sourceId: source.id } });
  }
  let variants = 0;
  for (const [makeName, modelName] of MODELS) {
    const canonical = db ? await db.catalogModel.findFirst({
      where: { slug: slug(modelName), make: { slug: slug(makeName) } },
    }) : null;
    if (db && !canonical) throw new Error(`Modelo base no encontrado: ${makeName} ${modelName}; importa vPIC primero`);
    for (const year of YEARS) {
      const params = new URLSearchParams({ year: String(year), make: makeName, model: modelName });
      const menu = await json(`menu/options?${params}`);
      const options = items(menu?.menuItem).filter(option => option?.value && /^\d+$/.test(String(option.value)));
      console.log(`${makeName} ${modelName} ${year}: ${options.length} configuraciones`);
      for (const option of options) {
        const data = await json(encodeURIComponent(option.value));
        if (Number(data.year) !== year || String(data.make).toUpperCase() !== makeName || data.model !== modelName) {
          throw new Error(`EPA ID ${option.value}: vehículo inesperado`);
        }
        variants++;
        if (!db) continue;
        const externalId = String(data.id);
        const variant = await db.catalogVariant.upsert({
          where: { modelId_year_marketCode_code: { modelId: canonical.id, year, marketCode: "US", code: `epa-${externalId}` } },
          create: { modelId: canonical.id, year, marketCode: "US", code: `epa-${externalId}`,
            trim: option.text, transmission: data.trany || null, drivetrain: data.drive || null },
          update: { trim: option.text, transmission: data.trany || null, drivetrain: data.drive || null },
        });
        await db.catalogVariantExternalId.upsert({
          where: { sourceId_externalId: { sourceId: source.id, externalId } },
          create: { sourceId: source.id, externalId, variantId: variant.id,
            sourceUrl: `https://www.fueleconomy.gov/ws/rest/vehicle/${externalId}` }, update: {},
        });
        const values = [
          ["engine", "displacement_l", data.displ, "L"],
          ["engine", "cylinders", data.cylinders, null],
          ["fuel", "fuel_type", data.fuelType, null],
          ["fuel_economy", "epa_city_mpg", data.city08, "mpg"],
          ["fuel_economy", "epa_highway_mpg", data.highway08, "mpg"],
          ["fuel_economy", "epa_combined_mpg", data.comb08, "mpg"],
        ].filter(([, , value]) => value !== null && value !== undefined && value !== "" && value !== "-1");
        await db.catalogSpecification.createMany({
          data: values.map(([system, key, value, unit]) => ({ variantId: variant.id, sourceId: source.id,
            externalId: `${externalId}:${key}`, system, key, value: String(value), unit,
            status: "DRAFT" })),
          skipDuplicates: true,
        });
      }
    }
  }
  if (db) await db.catalogImportRun.update({ where: { id: run.id }, data: { status: "SUCCEEDED", finishedAt: new Date(), counts: { variants } } });
  console.log(`${write ? "Importadas" : "Disponibles"}: ${variants} variantes US`);
} catch (error) {
  if (db && run) await db.catalogImportRun.update({ where: { id: run.id }, data: { status: "FAILED", finishedAt: new Date(), error: String(error) } });
  console.error(error);
  process.exitCode = 1;
} finally {
  await db?.$disconnect();
}
