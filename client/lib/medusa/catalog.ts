import { cache } from "react";
import type { StoreProduct, StoreProductVariant } from "@medusajs/types";
import {
  FINISHES,
  collectionIdForHandle,
  type Finish,
  type Handle,
  type HandleColorOption,
  type HandleImage,
  type HandleShape,
  type HandleVariant,
} from "@/lib/handles";
import { commerceConfigured } from "@/lib/medusa/config";
import { resolveStoreRegion } from "@/lib/medusa/region";
import { createMedusaSdk } from "@/lib/sdk";
import {
  EDGE_PULL_HEIGHT_MM,
  sectionWidthMmForShape,
} from "@/lib/handle-spec";
import { parseMountingGuide } from "@/lib/handle-mounting";

export { commerceConfigured };

/** Optional product metadata keys: `handles_shape`, `handles_finish`, `handles_dimensions` (JSON), `handles_model_url`, … */

const SHAPE_SET = new Set<HandleShape>([
  "knurled-cylinder",
  "teardrop-pull",
  "arc-bow",
  "sphere-knob",
  "ribbed-finger-pull",
  "architectural-bar",
  "carved-nub",
]);

const DEFAULT_SHAPE: HandleShape = "architectural-bar";
const FALLBACK_FINISH: Finish["id"] = "brass";

const PRODUCT_FIELDS =
  "*variants.calculated_price,*variants.options,*variants.options.option,+variants.metadata,+thumbnail,*images,+metadata,+handle,+title,+description,+id,+status,*variants,*collection,*tags,+weight,+created_at";

function metaString(
  md: Record<string, unknown> | null | undefined,
  key: string
): string | undefined {
  if (!md) return undefined;
  const v = md[key];
  if (v == null || v === "") return undefined;
  return String(v).trim();
}

/** Proxy uploaded Medusa assets through the storefront so WebGL never hits CORS. */
const ASSET_CACHE_BUST =
  process.env.MEDUSA_ASSET_VERSION ??
  process.env.NEXT_PUBLIC_MEDUSA_ASSET_VERSION ??
  "20260913-webp-lossless";

function storefrontAssetUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  if (/\/models\//i.test(value)) return null;
  const marker = "/static/uploads/";
  const markerIndex = value.indexOf(marker);
  if (markerIndex < 0) return value;
  const asset = value.slice(markerIndex + marker.length).split(/[?#]/, 1)[0];
  if (!asset) return value;
  // These URLs are immutable. Matte powder and brushed black ship independently.
  let version = ASSET_CACHE_BUST;
  if (/^ruchka(?:_pryamaya)?-matte-black\.glb$/i.test(asset)) {
    version += "-brush-20261226";
  } else if (/^ruchka(?:_pryamaya)?-matte-black-premium\.glb$/i.test(asset)) {
    version += "-powder-20261226";
  }
  return `/medusa-static/${asset}?v=${version}`;
}

/** `handles_photo_finishes`: `{ [upload file name]: colorId }`, set per photo in Admin. */
function parsePhotoFinishes(
  md: Record<string, unknown> | null | undefined
): Record<string, string> {
  const raw = metaString(md, "handles_photo_finishes");
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>)
        .filter(([, v]) => typeof v === "string" && v)
        .map(([k, v]) => [k, finishIdFromColorLabel(String(v))])
    );
  } catch {
    return {};
  }
}

function uploadFileName(url: string): string {
  const marker = "/static/uploads/";
  const at = url.indexOf(marker);
  return at < 0 ? url : url.slice(at + marker.length).split(/[?#]/, 1)[0];
}

function mapProductImages(
  product: StoreProduct,
  md: Record<string, unknown> | null | undefined
): HandleImage[] {
  const finishes = parsePhotoFinishes(md);
  const out: HandleImage[] = [];
  for (const image of product.images ?? []) {
    const url = storefrontAssetUrl(image.url);
    if (!url) continue;
    const finish = finishes[uploadFileName(image.url)];
    out.push(finish ? { url, finish } : { url });
  }
  return out;
}

function parseBool(v: string | undefined): boolean {
  if (!v) return false;
  return v === "1" || v.toLowerCase() === "true" || v.toLowerCase() === "yes";
}

function parseShape(v: string | undefined): HandleShape {
  if (!v) return DEFAULT_SHAPE;
  const s = v.trim() as HandleShape;
  return SHAPE_SET.has(s) ? s : DEFAULT_SHAPE;
}

function resolveShape(
  md: Record<string, unknown> | null | undefined,
  modelUrl: string | null
): HandleShape {
  const url = `${modelUrl ?? ""} ${metaString(md, "handles_model_url") ?? ""}`;
  if (/ruchka_pryamaya/i.test(url)) return "architectural-bar";
  if (/ruchka\.glb/i.test(url)) return "arc-bow";
  return parseShape(metaString(md, "handles_shape"));
}

function specDimensions(
  parsed: { length: number; width: number; projection: number },
  shape: HandleShape
): { length: number; width: number; projection: number } {
  return {
    length: parsed.length >= 146 ? parsed.length : 196,
    width: EDGE_PULL_HEIGHT_MM,
    projection: sectionWidthMmForShape(shape),
  };
}

function resolveModelUrl(
  md: Record<string, unknown> | null | undefined,
  product: StoreProduct,
  _shape: HandleShape
): string | null {
  return (
    storefrontAssetUrl(metaString(md, "handles_model_url")) ??
    (product.thumbnail && /\.(glb|gltf)(\?|$)/i.test(product.thumbnail)
      ? product.thumbnail
      : null)
  );
}

function parseFinish(v: string | undefined): Finish["id"] {
  if (!v) return FALLBACK_FINISH;
  return v.trim().toLowerCase();
}

function parseOptionalFinish(v: string | undefined): Finish["id"] | undefined {
  if (!v) return undefined;
  const finish = v.trim().toLowerCase();
  return finish || undefined;
}

function finishIdFromColorLabel(label: string): Finish["id"] {
  const lower = label.trim().toLowerCase();
  const byId = FINISHES.find((f) => f.id === lower);
  if (byId) return byId.id;
  const byLabel = FINISHES.find((f) => f.label.toLowerCase() === lower);
  return byLabel?.id ?? lower;
}

function parseSizeMm(v: string | undefined): number | undefined {
  if (!v) return undefined;
  const n = Number(String(v).replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : undefined;
}

function parseColorsMetadata(
  md: Record<string, unknown> | null | undefined
): HandleColorOption[] | undefined {
  const raw = metaString(md, "handles_colors");
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return undefined;
    const out: HandleColorOption[] = [];
    for (const item of parsed) {
      if (typeof item === "string") {
        const id = finishIdFromColorLabel(item);
        out.push({ id, label: item });
      } else if (item && typeof item === "object") {
        const o = item as Record<string, unknown>;
        const id = finishIdFromColorLabel(String(o.id ?? o.label ?? ""));
        const label = String(o.label ?? o.title ?? id);
        const textureUrl = storefrontAssetUrl(
          String(o.textureUrl ?? o.texture_url ?? "").trim()
        );
        const modelUrl = storefrontAssetUrl(
          String(o.modelUrl ?? o.model_url ?? "").trim()
        );
        out.push({
          id,
          label,
          ...(textureUrl ? { textureUrl } : {}),
          ...(modelUrl ? { modelUrl } : {}),
        });
      }
    }
    return out.length ? out : undefined;
  } catch {
    return undefined;
  }
}

function parseSizesMetadata(
  md: Record<string, unknown> | null | undefined
): number[] | undefined {
  const raw = metaString(md, "handles_sizes");
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      const nums = parsed
        .map((x) => Number(x))
        .filter((n) => Number.isFinite(n) && n > 0);
      return nums.length ? nums : undefined;
    }
  } catch {
    /* comma list */
  }
  const nums = raw
    .split(/[,;\s]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
  return nums.length ? nums : undefined;
}

function variantOptionMap(
  v: StoreProductVariant
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const o of v.options ?? []) {
    const title = o.option?.title ?? "Option";
    if (o.value) out[title] = o.value;
  }
  return out;
}

function parseDimensions(md: Record<string, unknown> | null | undefined): {
  length: number;
  width: number;
  projection: number;
} {
  const raw = metaString(md, "handles_dimensions");
  if (raw) {
    try {
      const o = JSON.parse(raw) as Record<string, unknown>;
      return {
        length: Number(o.length) || 196,
        width: Number(o.width) || 32,
        projection: Number(o.projection) || 17,
      };
    } catch {
      /* fall through */
    }
  }
  return { length: 196, width: 32, projection: 17 };
}

function parseMaterials(md: Record<string, unknown> | null | undefined): string[] {
  const raw = metaString(md, "handles_materials");
  if (raw) {
    try {
      const arr = JSON.parse(raw) as unknown;
      if (Array.isArray(arr)) {
        return arr.map((x) => String(x)).filter(Boolean);
      }
    } catch {
      /* comma list */
    }
    return raw.split(",").map((s) => s.trim()).filter(Boolean);
  }
  return ["—"];
}

function parseTags(product: StoreProduct): string[] {
  const fromMeta = metaString(product.metadata ?? undefined, "handles_tags");
  if (fromMeta) {
    return fromMeta.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  }
  return (
    product.tags
      ?.map((t) => t.value?.toLowerCase())
      .filter((v): v is string => Boolean(v)) ?? ["catalog"]
  );
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

/** Medusa v2 money fields are already expressed in the currency's major unit. */
function medusaAmount(amount: number | null | undefined): number {
  if (amount == null || Number.isNaN(amount)) return 0;
  return Number(amount);
}

function variantPrice(
  v: StoreProductVariant,
  regionCurrency: string
): { price: number; currency: string } | null {
  const cp = v.calculated_price;
  const amt = cp?.calculated_amount_with_tax ?? cp?.calculated_amount;
  const cur = (cp?.currency_code ?? regionCurrency).toUpperCase();
  if (amt == null) return null;
  return { price: medusaAmount(amt), currency: cur };
}

function mapProductVariants(
  product: StoreProduct,
  regionCurrency: string,
  defaultFinish: Finish["id"]
): HandleVariant[] {
  const variants = product.variants ?? [];
  const out: HandleVariant[] = [];

  for (const v of variants) {
    if (!v.id) continue;
    const priced = variantPrice(v, regionCurrency);
    if (!priced) continue;
    const md = v.metadata ?? undefined;
    const opts = variantOptionMap(v);
    const finish =
      parseOptionalFinish(metaString(md, "handles_finish")) ||
      (opts.Color ? finishIdFromColorLabel(opts.Color) : undefined) ||
      parseOptionalFinish(metaString(product.metadata ?? undefined, "handles_finish")) ||
      defaultFinish;
    const sizeMm =
      parseSizeMm(metaString(md, "handles_size_mm")) ||
      (opts.Size ? parseSizeMm(opts.Size) : undefined);
    out.push({
      id: v.id,
      sku: v.sku ?? null,
      finish,
      sizeMm,
      title: v.title ?? undefined,
      price: priced.price,
      currency: priced.currency,
    });
  }

  return out;
}

function cheapestVariantPrice(
  product: StoreProduct,
  regionCurrency: string
): { price: number; currency: string; variantId?: string } {
  const variants = product.variants ?? [];
  let best: { amount: number; currency: string; variantId?: string } | null = null;

  for (const v of variants) {
    const priced = variantPrice(v, regionCurrency);
    if (!priced) continue;
    if (!best || priced.price < best.amount) {
      best = {
        amount: priced.price,
        currency: priced.currency,
        variantId: v.id,
      };
    }
  }

  return {
    price: best?.amount ?? 0,
    currency: best?.currency ?? regionCurrency.toUpperCase(),
    variantId: best?.variantId,
  };
}

function productSlug(product: StoreProduct): string {
  const h = product.handle?.trim();
  if (h) return h;
  return product.id.replace(/[^a-zA-Z0-9-]+/g, "-").replace(/^-|-$/g, "") || "product";
}

export function mapStoreProductToHandle(
  product: StoreProduct,
  regionCurrency: string
): Handle {
  const md = product.metadata ?? undefined;
  const finish = parseFinish(metaString(md, "handles_finish"));
  const mappedVariants = mapProductVariants(product, regionCurrency, finish);
  const { price, currency, variantId } = cheapestVariantPrice(product, regionCurrency);
  const slug = productSlug(product);
  const created = product.created_at ? new Date(product.created_at).getFullYear() : undefined;
  const year = Number(metaString(md, "handles_year")) || created || new Date().getFullYear();

  const modelUrl = resolveModelUrl(md, product, parseShape(metaString(md, "handles_shape")));
  const shape = resolveShape(md, modelUrl);
  const dimensions = specDimensions(parseDimensions(md), shape);
  const tags = parseTags(product);
  const desc = product.description ? stripHtml(product.description) : null;
  const materials = parseMaterials(md).filter((m) => m && m !== "—");
  const images = mapProductImages(product, md);
  const designer = metaString(md, "handles_designer");
  const madeIn = metaString(md, "handles_made_in");
  const rawWeight = product.weight != null ? Number(product.weight) : NaN;

  return {
    slug,
    name: product.title?.trim() || slug,
    collection: collectionIdForHandle({
      shape,
      slug,
      name: product.title?.trim() || slug,
    }),
    designer: designer && designer !== "—" ? designer : "LONSO",
    year,
    price,
    currency,
    shape,
    finish,
    dimensions,
    weight: Number.isFinite(rawWeight) && rawWeight !== 80 ? rawWeight : shape === "arc-bow" ? 160 : 140,
    edition: metaString(md, "handles_edition") ?? null,
    madeIn: madeIn && madeIn !== "—" ? madeIn : null,
    leadDays: Number(metaString(md, "handles_lead_days")) || 1,
    materials: materials.length ? materials : ["Алюминиевый профиль"],
    tags,
    feature: parseBool(metaString(md, "handles_feature")),
    medusaProductId: product.id,
    variants: mappedVariants.length ? mappedVariants : undefined,
    availableColors: parseColorsMetadata(md),
    availableSizesMm: parseSizesMetadata(md),
    mountingGuide: parseMountingGuide(md?.handles_mounting),
    defaultVariantId: variantId,
    thumbnailUrl: storefrontAssetUrl(product.thumbnail),
    imageUrls: images.map((image) => image.url),
    images,
    modelUrl,
    description: desc,
    manifestoQuote:
      metaString(md, "handles_manifesto_quote") ??
      (desc ? desc.slice(0, 220) + (desc.length > 220 ? "…" : "") : null),
  };
}

async function fetchAllPublishedProducts(regionId: string, countryCode: string) {
  const sdk = createMedusaSdk();
  const out: StoreProduct[] = [];
  const limit = 50;
  let offset = 0;

  for (;;) {
    const { products, count } = await sdk.store.product.list({
      region_id: regionId,
      country_code: countryCode,
      limit,
      offset,
      fields: PRODUCT_FIELDS,
    });

    const list = products ?? [];
    out.push(...list);
    offset += limit;
    if (!list.length || out.length >= (count ?? 0)) break;
    if (offset > 5000) break;
  }

  return out.filter((p) => Boolean(p.handle?.trim()));
}

export async function fetchMedusaCatalogHandles(): Promise<Handle[] | null> {
  if (!commerceConfigured()) return null;

  try {
    const region = await resolveStoreRegion();
    const products = await fetchAllPublishedProducts(region.id, region.countryCode);
    const cc = region.currencyCode;
    if (!products.length) return null;

    const handles = products.map((p) => mapStoreProductToHandle(p, cc));
    return handles.sort((a, b) => {
      const fa = a.feature ? 1 : 0;
      const fb = b.feature ? 1 : 0;
      if (fb !== fa) return fb - fa;
      return (b.year - a.year) || a.slug.localeCompare(b.slug);
    });
  } catch (err) {
    console.error("[catalog] Medusa fetch failed", err);
    return null;
  }
}

/** Cached per-request in the App Router — avoids duplicate list calls across nested server components. */
export const getCatalogHandles = cache(async (): Promise<Handle[]> => {
  const remote = await fetchMedusaCatalogHandles();
  if (!remote?.length) {
    throw new Error("Medusa catalog is unavailable or has no published products.");
  }
  return remote;
});

export async function getCatalogHandleBySlug(
  slug: string
): Promise<Handle | undefined> {
  const all = await getCatalogHandles();
  return all.find((h) => h.slug === slug);
}
