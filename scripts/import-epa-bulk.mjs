// Uso:
//   node --env-file=.env scripts/import-epa-bulk.mjs --file=C:/ruta/vehicles.csv
//   node --env-file=.env scripts/import-epa-bulk.mjs --write
// Sin --write solo valida la descarga y el mapeo; nunca modifica la base.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";

const CSV_URL = "https://www.fueleconomy.gov/feg/epadata/vehicles.csv";
const YEARS = new Set([2023, 2024, 2025, 2026]);
const write = process.argv.includes("--write");
const file = process.argv.find(arg => arg.startsWith("--file="))?.slice(7);

// Los nombres de EPA son descripciones de configuraciones. Solo se fusionan
// con modelos vPIC cuando la equivalencia está revisada de forma explícita.
const rules = [
  ["Toyota", "camry", "CAR", /^Camry(?: AWD)?$/],
  ["Toyota", "corolla", "CAR", /^Corolla(?: Hybrid(?: AWD)?)?$/],
  ["Toyota", "rav4", "SUV", /^RAV4(?: (?:AWD|FWD|Hybrid(?: AWD)?))?$/],
  ["Honda", "accord", "CAR", /^Accord(?: Hybrid(?: .*)?)?$/],
  ["Honda", "civic", "CAR", /^Civic (?:4Dr|5Dr)$/],
  ["Honda", "cr-v", "SUV", /^CR-V (?:FWD|AWD)$/],
  ["Nissan", "sentra", "CAR", /^Sentra$/],
  ["Nissan", "versa", "CAR", /^Versa$/],
  ["Volkswagen", "jetta", "CAR", /^Jetta(?: Sport\/SE\/SEL)?$/],
  ["Volkswagen", "tiguan", "SUV", /^Tiguan(?: S| 4motion)?$/],
  ["Mazda", "cx-5", "SUV", /^CX-5 4WD$/],
  ["Mazda", "cx-50", "SUV", /^CX-50 4WD$/],
  ["Ford", "f-150", "PICKUP", /^F150 Pickup(?: .*)?$/],
  ["Ford", "mustang", "CAR", /^Mustang(?: Dark Horse)?$/],
  ["Chevrolet", "silverado", "PICKUP", /^Silverado (?:2WD|4WD|Mud Terrain Tires 4WD|4WD ZR2)$/],
  ["Chevrolet", "equinox", "SUV", /^Equinox (?:FWD|AWD)$/],
  ["BMW", "m4", "CAR", /^M4(?: Competition)?(?: M xDrive)? (?:Coupe|Convertible)$/],
  ["Hyundai", "elantra", "CAR", /^Elantra(?: Hybrid(?: Blue)?)?$/],
  ["Hyundai", "tucson", "SUV", /^Tucson (?:FWD|AWD|Hybrid(?: Blue)?|Plug-in Hybrid)$/],
  ["Kia", "sorento", "SUV", /^Sorento (?:FWD|AWD)$/],
  ["Kia", "sportage", "SUV", /^Sportage (?:FWD|AWD|X-pro)$/],
].map(([make, slug, category, pattern]) => ({ make, slug, category, pattern }));

const byMake = new Map();
for (const rule of rules) {
  const list = byMake.get(rule.make) ?? [];
  list.push(rule);
  byMake.set(rule.make, list);
}

function* csvRows(text) {
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field.replace(/\r$/, ""));
      yield row;
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (quoted) throw new Error("CSV EPA incompleto: comillas sin cerrar");
  if (row.length || field) { row.push(field.replace(/\r$/, "")); yield row; }
}

async function loadCsv() {
  if (file) return readFile(file, "utf8");
  const response = await fetch(CSV_URL, { signal: AbortSignal.timeout(90000) });
  if (!response.ok) throw new Error(`EPA HTTP ${response.status}`);
  return response.text();
}

function selectRows(text) {
  const rows = csvRows(text);
  const header = rows.next().value?.map((name, index) => index === 0 ? name.replace(/^\uFEFF/, "") : name);
  if (!header) throw new Error("CSV EPA vacío");
  const required = ["id", "year", "make", "model", "trany", "drive", "VClass", "displ", "cylinders", "fuelType", "fuelType1", "city08", "highway08", "comb08"];
  const columns = new Map(header.map((name, index) => [name, index]));
  for (const name of required) if (!columns.has(name)) throw new Error(`Columna EPA ausente: ${name}`);
  const get = (row, name) => row[columns.get(name)] ?? "";
  const selected = [];
  const ids = new Set();
  let total = 0;
  for (const row of rows) {
    if (row.length === 1 && !row[0]) continue;
    total++;
    if (row.length !== header.length) throw new Error(`CSV EPA fila ${total + 1}: ${row.length} columnas, esperadas ${header.length}`);
    const year = Number(get(row, "year"));
    if (!YEARS.has(year)) continue;
    const make = get(row, "make");
    const model = get(row, "model");
    const matching = (byMake.get(make) ?? []).filter(rule => rule.pattern.test(model));
    if (matching.length > 1) throw new Error(`Mapeo ambiguo: ${make} ${model}`);
    if (!matching.length) continue;
    const id = get(row, "id");
    if (!/^\d+$/.test(id) || ids.has(id)) throw new Error(`ID EPA inválido o duplicado: ${id}`);
    ids.add(id);
    selected.push({
      id, year, make, model, rule: matching[0],
      trany: get(row, "trany"), drive: get(row, "drive"), vehicleClass: get(row, "VClass"),
      displ: get(row, "displ"), cylinders: get(row, "cylinders"),
      fuelType: get(row, "fuelType"), fuelType1: get(row, "fuelType1"),
      city: get(row, "city08"), highway: get(row, "highway08"), combined: get(row, "comb08"),
    });
  }
  if (total < 30000 || selected.length < 300) throw new Error(`Descarga EPA sospechosa: ${total} filas, ${selected.length} seleccionadas`);
  return { total, selected: selected.sort((a, b) => Number(a.id) - Number(b.id)) };
}

function specifications(row, variantId, sourceId) {
  const electric = /Electricity/i.test(row.fuelType1);
  const mpgUnit = electric ? "MPGe" : "mpg";
  const values = [
    ["engine", "displacement_l", row.displ, "L"],
    ["engine", "cylinders", row.cylinders, null],
    ["fuel", "fuel_type", row.fuelType, null],
    ["vehicle", "epa_class", row.vehicleClass, null],
    ["fuel_economy", "epa_city_mpg", row.city, mpgUnit],
    ["fuel_economy", "epa_highway_mpg", row.highway, mpgUnit],
    ["fuel_economy", "epa_combined_mpg", row.combined, mpgUnit],
  ];
  return values.filter(([, key, value]) => value && value !== "-1" && (!key.endsWith("_mpg") || Number(value) > 0))
    .map(([system, key, value, unit]) => ({
      variantId, sourceId, externalId: `${row.id}:${key}`, system, key, value, unit, status: "DRAFT",
    }));
}

const db = new PrismaClient();
let run;
try {
  const text = await loadCsv();
  const sha256 = createHash("sha256").update(text).digest("hex");
  const { total, selected } = selectRows(text);
  const makes = await db.catalogMake.findMany({
    where: { slug: { in: [...new Set(rules.map(rule => rule.make.toLowerCase()))] } },
    include: { models: { select: { id: true, name: true, slug: true, category: true } } },
  });
  const models = new Map(makes.flatMap(make => make.models.map(model => [`${make.slug}:${model.slug}`, model])));
  for (const row of selected) {
    row.canonical = models.get(`${row.make.toLowerCase()}:${row.rule.slug}`);
    if (!row.canonical) throw new Error(`Modelo vPIC faltante: ${row.make} ${row.rule.slug}`);
  }
  const source = await db.catalogSource.findUnique({ where: { key: "epa-fueleconomy" } });
  const existing = source ? await db.catalogVariantExternalId.findMany({
    where: { sourceId: source.id, externalId: { in: selected.map(row => row.id) } },
    select: { externalId: true, variant: { select: { modelId: true, year: true } } },
  }) : [];
  const existingById = new Map(existing.map(item => [item.externalId, item.variant]));
  for (const row of selected) {
    const found = existingById.get(row.id);
    if (found && (found.modelId !== row.canonical.id || found.year !== row.year)) {
      throw new Error(`EPA ${row.id} ya está ligado a otro modelo o año`);
    }
  }
  const byModel = new Map();
  for (const row of selected) {
    const key = `${row.make} ${row.canonical.name}`;
    byModel.set(key, (byModel.get(key) ?? 0) + 1);
  }
  console.log(JSON.stringify({ source: CSV_URL, sha256, csvRows: total, matched: selected.length, alreadyLinked: existing.length, models: Object.fromEntries(byModel) }, null, 2));
  if (write) {
    const actualSource = source ?? await db.catalogSource.create({ data: {
      key: "epa-fueleconomy", name: "FuelEconomy.gov (EPA/DOE)", homepageUrl: "https://www.fueleconomy.gov/feg/ws/index.shtml",
      reusePolicy: "OPEN_REUSE", licenseNote: "Consumos estimados EPA para mercado estadounidense; no son especificaciones de servicio.", reviewedAt: new Date(),
    } });
    run = await db.catalogImportRun.create({ data: { sourceId: actualSource.id } });
    const variantData = selected.map(row => ({
      modelId: row.canonical.id, year: row.year, marketCode: "US", code: `epa-${row.id}`,
      trim: row.model !== row.canonical.name ? row.model : null,
      transmission: row.trany || null, drivetrain: row.drive || null, bodyStyle: row.vehicleClass || null,
    }));
    const created = await db.catalogVariant.createMany({ data: variantData, skipDuplicates: true });
    const variants = await db.catalogVariant.findMany({
      where: { marketCode: "US", code: { in: selected.map(row => `epa-${row.id}`) } },
      select: { id: true, code: true, modelId: true, year: true },
    });
    const byCode = new Map(variants.map(variant => [variant.code, variant]));
    if (byCode.size !== selected.length) throw new Error(`Variantes EPA esperadas ${selected.length}, encontradas ${byCode.size}`);
    for (const row of selected) {
      const variant = byCode.get(`epa-${row.id}`);
      if (variant.modelId !== row.canonical.id || variant.year !== row.year) throw new Error(`Variante EPA ${row.id} mal vinculada`);
    }
    const links = selected.map(row => ({
      sourceId: actualSource.id, externalId: row.id, variantId: byCode.get(`epa-${row.id}`).id,
      sourceUrl: `https://www.fueleconomy.gov/ws/rest/vehicle/${row.id}`,
    }));
    const linked = await db.catalogVariantExternalId.createMany({ data: links, skipDuplicates: true });
    const specData = selected.flatMap(row => specifications(row, byCode.get(`epa-${row.id}`).id, actualSource.id));
    const priorSpecs = await db.catalogSpecification.findMany({
      where: { sourceId: actualSource.id, externalId: { in: specData.map(spec => spec.externalId) } },
      select: { id: true, externalId: true, variantId: true, value: true, unit: true },
    });
    const priorById = new Map(priorSpecs.map(spec => [spec.externalId, spec]));
    const newSpecs = specData.filter(spec => !priorById.has(spec.externalId));
    let specsCreated = 0;
    for (let i = 0; i < newSpecs.length; i += 500) {
      const batch = await db.catalogSpecification.createMany({ data: newSpecs.slice(i, i + 500), skipDuplicates: true });
      specsCreated += batch.count;
    }
    let specsUpdated = 0;
    for (const spec of specData) {
      const previous = priorById.get(spec.externalId);
      if (!previous) continue;
      if (previous.variantId !== spec.variantId) throw new Error(`Especificación EPA ${spec.externalId} ligada a otra variante`);
      if (previous.value === spec.value && previous.unit === spec.unit) continue;
      await db.catalogSpecification.update({ where: { id: previous.id }, data: { value: spec.value, unit: spec.unit } });
      specsUpdated++;
    }
    let categoriesUpdated = 0;
    for (const rule of rules) {
      const model = models.get(`${rule.make.toLowerCase()}:${rule.slug}`);
      const result = await db.catalogModel.updateMany({ where: { id: model.id, category: "OTHER" }, data: { category: rule.category } });
      categoriesUpdated += result.count;
    }
    const counts = { csvRows: total, matched: selected.length, variantsCreated: created.count,
      externalIdsCreated: linked.count, specsCreated, specsUpdated, categoriesUpdated, sha256 };
    await db.catalogImportRun.update({ where: { id: run.id }, data: { status: "SUCCEEDED", finishedAt: new Date(), counts } });
    console.log(JSON.stringify({ imported: counts }, null, 2));
  }
} catch (error) {
  if (run) await db.catalogImportRun.update({ where: { id: run.id }, data: { status: "FAILED", finishedAt: new Date(), error: String(error) } });
  console.error(error);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
