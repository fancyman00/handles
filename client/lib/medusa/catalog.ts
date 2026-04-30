import { cache } from "react";
import type { StoreProduct } from "@medusajs/types";
import { FINISHES, HANDLES, type Finish, type Handle, type HandleShape } from "@/lib/handles";
import { createMedusaSdk } from "@/lib/sdk";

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
  "*variants.calculated_price,+thumbnail,*images,+metadata,+handle,+title,+description,+id,+status,*variants,*collection,*tags,+weight,+created_at";

function metaString(
  md: Record<string, unknown> | null | undefined,
  key: string
): string | undefined {
  if (!md) return undefined;
  const v = md[key];
  if (v == null || v === "") return undefined;
  return String(v).trim();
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

function parseFinish(v: string | undefined): Finish["id"] {
  if (!v) return FALLBACK_FINISH;
  const id = v.trim() as Finish["id"];
  return FINISHES.some((f) => f.id === id) ? id : FALLBACK_FINISH;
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
        length: Number(o.length) || 96,
        width: Number(o.width) || 16,
        projection: Number(o.projection) || 30,
      };
    } catch {
      /* fall through */
    }
  }
  return { length: 96, width: 16, projection: 30 };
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

/** Medusa money: `calculated_amount` is in the smallest currency unit (e.g. cents). */
function minorToMajor(amount: number | null | undefined, currency: string): number {
  if (amount == null || Number.isNaN(amount)) return 0;
  const c = currency.toLowerCase();
  if (c === "jpy" || c === "krw" || c === "vnd") return amount;
  return Math.round(amount) / 100;
}

function cheapestVariantPrice(
  product: StoreProduct,
  regionCurrency: string
): { price: number; currency: string } {
  const variants = product.variants ?? [];
  let best: { amount: number; currency: string } | null = null;

  for (const v of variants) {
    const cp = v.calculated_price;
    const amt = cp?.calculated_amount_with_tax ?? cp?.calculated_amount;
    const cur = (cp?.currency_code ?? regionCurrency).toUpperCase();
    if (amt == null) continue;
    const major = minorToMajor(amt, cur);
    if (!best || major < best.amount) {
      best = { amount: major, currency: cur };
    }
  }

  return {
    price: best?.amount ?? 0,
    currency: best?.currency ?? regionCurrency.toUpperCase(),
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
  const { price, currency } = cheapestVariantPrice(product, regionCurrency);
  const slug = productSlug(product);
  const created = product.created_at ? new Date(product.created_at).getFullYear() : undefined;
  const year = Number(metaString(md, "handles_year")) || created || new Date().getFullYear();

  const dimensions = parseDimensions(md);
  const tags = parseTags(product);
  const desc = product.description ? stripHtml(product.description) : null;

  const modelUrl =
    metaString(md, "handles_model_url") ??
    (product.thumbnail && /\.(glb|gltf)(\?|$)/i.test(product.thumbnail)
      ? product.thumbnail
      : null);

  return {
    slug,
    name: product.title?.trim() || slug,
    collection:
      metaString(md, "handles_collection") ?? product.collection?.title ?? "Catalog",
    designer: metaString(md, "handles_designer") ?? "—",
    year,
    price,
    currency,
    shape: parseShape(metaString(md, "handles_shape")),
    finish: parseFinish(metaString(md, "handles_finish")),
    dimensions,
    weight: product.weight != null ? Number(product.weight) : 80,
    edition: metaString(md, "handles_edition") ?? null,
    madeIn: metaString(md, "handles_made_in") ?? "—",
    leadDays: Number(metaString(md, "handles_lead_days")) || 7,
    materials: parseMaterials(md),
    tags,
    feature: parseBool(metaString(md, "handles_feature")),
    medusaProductId: product.id,
    thumbnailUrl: product.thumbnail,
    modelUrl,
    description: desc,
    manifestoQuote:
      metaString(md, "handles_manifesto_quote") ??
      (desc ? desc.slice(0, 220) + (desc.length > 220 ? "…" : "") : null),
  };
}

async function resolveRegion() {
  const sdk = createMedusaSdk();
  const { regions } = await sdk.store.region.list({
    fields: "id,currency_code,*countries",
    limit: 50,
    offset: 0,
  });

  if (!regions?.length) {
    throw new Error("No regions returned from Medusa Store API.");
  }

  const prefer = process.env.NEXT_PUBLIC_DEFAULT_REGION?.trim().toLowerCase();
  if (prefer) {
    const hit = regions.find((r) =>
      r.countries?.some((c) => (c.iso_2 ?? "").toLowerCase() === prefer)
    );
    if (hit) {
      const cc = hit.countries?.find((c) => (c.iso_2 ?? "").toLowerCase() === prefer);
      return {
        region: hit,
        countryCode: cc?.iso_2 ?? hit.countries?.[0]?.iso_2 ?? prefer.toUpperCase(),
      };
    }
  }

  const first = regions[0]!;
  return {
    region: first,
    countryCode:
      first.countries?.[0]?.iso_2 ??
      prefer?.toUpperCase() ??
      "us",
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

function catalogConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL &&
      process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
  );
}

export async function fetchMedusaCatalogHandles(): Promise<Handle[] | null> {
  if (!catalogConfigured()) return null;

  try {
    const { region, countryCode } = await resolveRegion();
    const cc = region.currency_code ?? "eur";
    const products = await fetchAllPublishedProducts(region.id, countryCode);
    if (!products.length) return null;

    const handles = products.map((p) => mapStoreProductToHandle(p, cc));
    return handles.sort((a, b) => {
      const fa = a.feature ? 1 : 0;
      const fb = b.feature ? 1 : 0;
      if (fb !== fa) return fb - fa;
      return (b.year - a.year) || a.slug.localeCompare(b.slug);
    });
  } catch {
    return null;
  }
}

/** Cached per-request in the App Router — avoids duplicate list calls across nested server components. */
export const getCatalogHandles = cache(async (): Promise<Handle[]> => {
  const remote = await fetchMedusaCatalogHandles();
  return remote ?? HANDLES;
});

export async function getCatalogHandleBySlug(
  slug: string
): Promise<Handle | undefined> {
  const all = await getCatalogHandles();
  return all.find((h) => h.slug === slug);
}
