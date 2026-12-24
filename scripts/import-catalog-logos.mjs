// pnpm catalog:logos [--write]
// Sin --write valida fuentes y marcas. Con --write sube logos faltantes al Blob.
import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { put } from "@vercel/blob";

const simpleIcons = [
  "bmw", "chevrolet", "ford", "mazda", "nissan", "toyota",
  "honda", "volkswagen", "kia", "hyundai", "audi", "jeep", "renault", "suzuki",
  "acura", "cadillac", "chrysler", "infiniti", "mitsubishi", "subaru", "volvo", "porsche", "ram",
];
const commons = [
  ["mercedes-benz", "File:Mercedes-Benz (2025).svg"],
  ["dodge", "File:Dodge 2022 logo.svg"],
  ["buick", "File:Buick-logo.svg"],
  ["gmc", "File:GMC.svg"],
  ["lexus", "File:Lexus Logo.svg"],
  ["lincoln", "File:Logo-lincoln-01.svg"],
];
const write = process.argv.includes("--write");
const token = process.env.CATALOG_BLOB_READ_WRITE_TOKEN || process.env.BLOB_READ_WRITE_TOKEN;
const db = new PrismaClient();

function plain(value) { return String(value ?? "").replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").trim(); }
async function download(url) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await fetch(url, { headers: { "User-Agent": "ControlTaller/1.0 (brand logo import)" }, signal: AbortSignal.timeout(30000) });
    if (response.status === 429 || response.status >= 500) {
      if (attempt === 4) throw new Error(`HTTP ${response.status}: ${url}`);
      await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)));
      continue;
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.length || bytes.length > 2 * 1024 * 1024) throw new Error(`Tamaño inesperado: ${url}`);
    return bytes;
  }
}
async function commonsFile(title) {
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.search = new URLSearchParams({ action: "query", titles: title, prop: "imageinfo", iiprop: "url|mime|extmetadata", format: "json" }).toString();
  const response = await fetch(url, { headers: { "User-Agent": "ControlTaller/1.0 (brand logo import)" }, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Commons HTTP ${response.status}`);
  const page = Object.values((await response.json()).query?.pages ?? {})[0];
  const info = page?.imageinfo?.[0];
  if (!info?.url?.startsWith("https://upload.wikimedia.org/")) throw new Error(`Archivo Commons ausente: ${title}`);
  const meta = info.extmetadata ?? {};
  const originalUrl = new URL(info.url);
  originalUrl.search = "";
  return { bytes: await download(originalUrl.href), url: info.descriptionurl, originalUrl: originalUrl.href,
    author: plain(meta.Artist?.value), license: plain(meta.LicenseShortName?.value) || "Public domain",
    licenseUrl: plain(meta.LicenseUrl?.value) || info.descriptionurl };
}

try {
  if (write && !token) throw new Error("Falta token de Vercel Blob");
  const sources = write ? {
    simple: await db.catalogSource.upsert({ where: { key: "simple-icons-brand-logos" }, create: { key: "simple-icons-brand-logos", name: "Simple Icons", homepageUrl: "https://simpleicons.org/", termsUrl: "https://github.com/simple-icons/simple-icons/blob/develop/DISCLAIMER.md", reusePolicy: "OPEN_REUSE", licenseNote: "Iconos del proyecto Simple Icons; la marca comercial pertenece a su titular." }, update: {} }),
    commons: await db.catalogSource.upsert({ where: { key: "commons-brand-logos" }, create: { key: "commons-brand-logos", name: "Wikimedia Commons", homepageUrl: "https://commons.wikimedia.org/", reusePolicy: "OPEN_REUSE", licenseNote: "Ver licencia y titular de la marca por archivo." }, update: {} }),
  } : null;

  let saved = 0;
  const entries = [
    ...simpleIcons.map(make => ({ make, type: "simple" })),
    ...commons.map(([make, title]) => ({ make, type: "commons", title })),
  ];
  for (const entry of entries) {
    try {
      const make = await db.catalogMake.findUnique({ where: { slug: entry.make }, select: { id: true } });
      if (!make) throw new Error(`Marca ausente: ${entry.make}`);
      if (write) {
        const published = await db.catalogImage.findFirst({
          where: { makeId: make.id, kind: "LOGO", status: "PUBLISHED", blobUrl: { not: null } },
          select: { id: true },
        });
        if (published) { console.log(`${entry.make}: ya publicado`); continue; }
      }
      let asset;
      if (entry.type === "simple") {
        const url = `https://cdn.simpleicons.org/${entry.make}`;
        asset = { bytes: await download(url), url: `https://simpleicons.org/?q=${entry.make}`, originalUrl: url, author: "Simple Icons", license: "CC0 (icono)", licenseUrl: "https://github.com/simple-icons/simple-icons/blob/develop/LICENSE.md" };
      } else asset = await commonsFile(entry.title);

      const svg = true;
      if (!asset.bytes.toString("utf8").includes("<svg") || /<script\b|onload\s*=|javascript:/i.test(asset.bytes.toString("utf8"))) throw new Error(`SVG inválido: ${entry.make}`);
      const sha256 = createHash("sha256").update(asset.bytes).digest("hex");
      const extension = "svg";
      const blobPath = `catalogo/marcas/${entry.make}/logo/${sha256}.${extension}`;
      console.log(`${entry.make}: ${entry.type}, ${asset.bytes.length} bytes`);
      if (!write) continue;
      const source = sources[entry.type];
      const sourceFileId = entry.make;
      const existing = await db.catalogImage.findUnique({ where: { sourceId_sourceFileId: { sourceId: source.id, sourceFileId } } });
      if (existing?.sha256 === sha256 && existing.blobUrl) { console.log("  ya cargado"); continue; }
      const blob = await put(blobPath, asset.bytes, { access: "public", token, contentType: svg ? "image/svg+xml" : "image/png", addRandomSuffix: false });
      await db.catalogImage.upsert({
        where: { sourceId_sourceFileId: { sourceId: source.id, sourceFileId } },
        create: { sourceId: source.id, sourceFileId, sourceUrl: asset.url, originalUrl: asset.originalUrl, blobUrl: blob.url, blobPath, kind: "LOGO", makeId: make.id, caption: `Logo ${entry.make}`, author: asset.author, license: asset.license, licenseUrl: asset.licenseUrl, mimeType: svg ? "image/svg+xml" : "image/png", sha256, status: "PUBLISHED", reviewedAt: new Date() },
        update: { sourceUrl: asset.url, originalUrl: asset.originalUrl, blobUrl: blob.url, blobPath, author: asset.author, license: asset.license, licenseUrl: asset.licenseUrl, sha256, status: "PUBLISHED", reviewedAt: new Date() },
      });
      saved++;
      if (entry.type === "commons") await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (error) { console.error(`ERROR ${entry.make}: ${error.message}`); process.exitCode = 1; }
  }
  console.log(write ? `Logos nuevos/actualizados: ${saved}` : `Logos validados: ${entries.length}`);
} finally { await db.$disconnect(); }
