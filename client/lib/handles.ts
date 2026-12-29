import type { HandleMountingEntry } from "@/lib/handle-mounting";

export type Finish = {
  id: string;
  label: string;
  hex: string;
  metalness: number;
  roughness: number;
};

/** Commercial storefront finishes (Medusa color IDs stay stable). */
export const CATALOG_FINISH_IDS = [
  "matte-black-premium",
  "matte-black",
  "matte-gold",
  "brushed-silver",
  "matte-white",
] as const;

export type CatalogFinishId = (typeof CATALOG_FINISH_IDS)[number];

export const FINISHES: Finish[] = [
  {
    id: "matte-black-premium",
    label: "Black matte",
    hex: "#101113",
    metalness: 0.04,
    roughness: 0.62,
  },
  { id: "matte-black", label: "Black brushed", hex: "#111214", metalness: 0.04, roughness: 0.76 },
  { id: "matte-gold", label: "Brushed gold", hex: "#c89b48", metalness: 0.9, roughness: 0.4 },
  {
    id: "brushed-silver",
    label: "Brushed chrome",
    hex: "#b8bec2",
    metalness: 0.96,
    roughness: 0.4,
  },
  {
    id: "matte-white",
    label: "White matte",
    hex: "#e6e4dd",
    metalness: 0.02,
    roughness: 0.66,
  },
  // Legacy IDs kept only so older assets/metadata still resolve in getFinish.
  { id: "brass", label: "Unlacquered Brass", hex: "#c8a561", metalness: 0.95, roughness: 0.28 },
  { id: "bronze", label: "Oil-rubbed Bronze", hex: "#5a4332", metalness: 0.85, roughness: 0.45 },
  { id: "copper", label: "Hand-hammered Copper", hex: "#c07a4b", metalness: 0.92, roughness: 0.38 },
  { id: "oxide", label: "Verdigris Oxide", hex: "#6b8779", metalness: 0.4, roughness: 0.7 },
  { id: "rust", label: "Patinated Iron", hex: "#8a3b27", metalness: 0.55, roughness: 0.85 },
  { id: "bone", label: "Ceramic Bone", hex: "#e9dfcd", metalness: 0.1, roughness: 0.6 },
];

export function isCatalogFinishId(id: string): id is CatalogFinishId {
  return (CATALOG_FINISH_IDS as readonly string[]).includes(id);
}

/** The powder-coated premium series; the brushed finishes are the standard range. */
export const PREMIUM_FINISH_IDS: readonly CatalogFinishId[] = ["matte-black-premium", "matte-white"];

export function isPremiumFinish(id: string): boolean {
  return (PREMIUM_FINISH_IDS as readonly string[]).includes(id);
}

const COATING_MATERIAL = /порошк|покрыти|анодир|powder|coat|anodi/i;

/** Coating depends on the finish (only the premium series is powder-coated), so product-level coating entries are replaced by the finish's own. */
export function materialsForFinish(
  materials: string[],
  finishId: Finish["id"],
  t: (key: string) => string
): string[] {
  const base = materials.filter((m) => m && m !== "—" && !COATING_MATERIAL.test(m));
  return isCatalogFinishId(finishId) ? [...base, t(`finishes.${finishId}Coating`)] : base;
}

export type HandleShape =
  | "knurled-cylinder"
  | "teardrop-pull"
  | "arc-bow"
  | "sphere-knob"
  | "ribbed-finger-pull"
  | "architectural-bar"
  | "carved-nub";

export type HandleImage = {
  url: string;
  finish?: Finish["id"];
};

export type HandleColorOption = {
  id: Finish["id"];
  label: string
  textureUrl?: string;
  /** Per-finish GLB from Medusa `handles_colors.modelUrl`. */
  modelUrl?: string;
};

export type HandleVariant = {
  id: string;
  sku?: string | null;
  /** From variant metadata `handles_finish` or product default */
  finish?: Finish["id"];
  /** Overall length option (mm) from `handles_size_mm` or Size option */
  sizeMm?: number;
  title?: string;
  price: number;
  currency: string;
};

export type Handle = {
  slug: string;
  name: string;
  collection: string;
  designer: string;
  year: number;
  price: number;
  currency: string;
  shape: HandleShape;
  finish: Finish["id"];
  dimensions: { length: number; width: number; projection: number };
  weight: number;
  edition: string | null;
  /** Country of manufacture as entered in Admin; nothing is assumed when empty. */
  madeIn: string | null;
  leadDays: number;
  materials: string[];
  tags: string[];
  feature?: boolean;
  /** When set (e.g. from Medusa), GLB preview replaces procedural geometry */
  modelUrl?: string | null;
  /** Texture chosen for the current finish in the 3D preview. */
  finishTextureUrl?: string | null;
  thumbnailUrl?: string | null;
  imageUrls?: string[];
  /** Product photos; `finish` is the colour the Seller tagged the photo with in Admin. */
  images?: HandleImage[];
  medusaProductId?: string;
  /** Medusa variants for cart / checkout */
  variants?: HandleVariant[];
  /** From product metadata `handles_colors` */
  availableColors?: HandleColorOption[];
  /** From product metadata `handles_sizes` (mm) — overall handle length */
  availableSizesMm?: number[];
  /** Length → fastening cheat sheet from `handles_mounting` */
  mountingGuide?: HandleMountingEntry[];
  defaultVariantId?: string;
  /** Plain text for SEO / PDP when i18n copy is absent */
  description?: string | null;
  manifestoQuote?: string | null;
};

export function catalogHandleHref(
  { slug, finish }: Pick<Handle, "slug" | "finish">,
  lengthMm: number | null
): string {
  const params = new URLSearchParams({ finish });
  if (lengthMm != null) params.set("size", String(lengthMm));
  return `/handle/${slug}?${params}`;
}

/** Pick a Medusa variant for cart by color + size (mm). */
export function pickVariantForHandle(
  handle: Handle,
  finishId: Finish["id"],
  sizeMm?: number
): HandleVariant | undefined {
  const variants = handle.variants;
  if (!variants?.length) return undefined;

  if (sizeMm != null) {
    const exact = variants.find(
      (v) => v.finish === finishId && v.sizeMm === sizeMm
    );
    // Never substitute a different length for a sized product.
    if (exact || variants.some((v) => v.sizeMm != null)) return exact;
  }

  const byFinish = variants.find((v) => v.finish === finishId);
  if (byFinish) return byFinish;

  if (handle.defaultVariantId) {
    const def = variants.find((v) => v.id === handle.defaultVariantId);
    if (def) return def;
  }

  const productFinish = variants.find((v) => v.finish === handle.finish);
  if (productFinish) return productFinish;

  return variants[0];
}

export const DEFAULT_CENTRES_MM = [146, 196, 296, 396, 496, 596, 800, 1000, 1180];

export function centresForHandle(handle: Handle): number[] {
  const fromProduct = handle.availableSizesMm?.filter((n) => Number.isFinite(n) && n > 0) ?? [];
  if (fromProduct.length && !isLegacyCentreList(fromProduct)) {
    return [...fromProduct].sort((a, b) => a - b);
  }
  return [...DEFAULT_CENTRES_MM];
}

function isLegacyCentreList(sizes: number[]): boolean {
  const max = Math.max(...sizes);
  const min = Math.min(...sizes);
  return max <= 288 && min >= 96 && !sizes.includes(146) && !sizes.includes(1180);
}

export function colorsForHandle(handle: Handle): HandleColorOption[] {
  if (handle.availableColors?.length) {
    return handle.availableColors;
  }

  const variantFinishes = Array.from(
    new Set(
      handle.variants
        ?.map((variant) => variant.finish)
        .filter((id): id is Finish["id"] => Boolean(id)) ?? []
    )
  );
  if (variantFinishes.length) {
    return variantFinishes.map((id) => {
      const finish = getFinish(id);
      return { id, label: finish.label };
    });
  }

  const finish = getFinish(handle.finish);
  return [{ id: finish.id, label: finish.label }];
}

export function handlePurchasable(handle: Handle): boolean {
  return Boolean(handle.variants?.length && handle.variants[0]?.id);
}

export const HANDLE_COLLECTION_IDS = ["concealed", "straight"] as const;
export type HandleCollectionId = (typeof HANDLE_COLLECTION_IDS)[number];

export function collectionIdForHandle(input: {
  shape: HandleShape;
  slug?: string;
  name?: string;
}): HandleCollectionId {
  const slug = (input.slug ?? "").toLowerCase();
  const name = (input.name ?? "").toLowerCase();
  if (slug === "pryamaya" || /прям|straight/.test(name)) return "straight";
  if (slug === "handles" || /скрыт|conceal|hidden/.test(name)) return "concealed";
  if (input.shape === "architectural-bar") return "straight";
  return "concealed";
}

export function collectionLabelKey(id: string) {
  if (id === "straight") return "catalog.colStraight";
  if (id === "concealed") return "catalog.colConcealed";
  return "";
}

/** Series: LORA (arc / 39 mm) and CADO (straight / 32 mm). Internal collection ids stay concealed | straight. */
export function profileCodeForHandle(handle: Pick<Handle, "collection" | "shape" | "slug">): "39" | "32" {
  const collection = collectionIdForHandle(handle);
  return collection === "straight" ? "32" : "39";
}

export function profileLabelKey(handle: Pick<Handle, "collection" | "shape" | "slug">) {
  return profileCodeForHandle(handle) === "32"
    ? "catalog.profile32"
    : "catalog.profile39";
}

export function profileSpecKey(handle: Pick<Handle, "collection" | "shape" | "slug">) {
  return profileCodeForHandle(handle) === "32"
    ? "catalog.profile32Spec"
    : "catalog.profile39Spec";
}

export function seriesNameForHandle(handle: Pick<Handle, "collection" | "shape" | "slug">) {
  return profileCodeForHandle(handle) === "32" ? "CADO" : "LORA";
}

export function collectionSpecKey(id: string) {
  if (id === "straight") return "catalog.profile32Spec";
  if (id === "concealed") return "catalog.profile39Spec";
  return "";
}

export function translateCollection(id: string, t: (key: string) => string) {
  const key = collectionLabelKey(id);
  if (!key) return id;
  const label = t(key);
  return label === key ? id : label;
}

export function uniqueCollectionsFrom(handles: Handle[]) {
  const ids = Array.from(new Set(handles.map((h) => h.collection)));
  return ids.sort((a, b) => {
    const rank = (id: string) => {
      const i = HANDLE_COLLECTION_IDS.indexOf(id as HandleCollectionId);
      return i === -1 ? HANDLE_COLLECTION_IDS.length : i;
    };
    return rank(a) - rank(b) || a.localeCompare(b);
  });
}

export function getFinish(id: Finish["id"]) {
  return FINISHES.find((f) => f.id === id) ?? {
    ...FINISHES[0]!,
    id,
    label: id,
  };
}

export type HandlePriceQuote = {
  /** Cheapest matching variant. */
  price: number;
  currency: string;
  /** False when several matching variants differ in price — show "from". */
  exact: boolean;
};

/**
 * Price shown in listings. Narrowed by finish and, when the buyer already
 * picked one, by length — otherwise the cheapest matching variant with a
 * "from" marker.
 */
export function quotePriceForHandle(
  handle: Handle,
  finishId?: Finish["id"] | null,
  sizeMm?: number | null
): HandlePriceQuote {
  let matching = handle.variants ?? [];
  if (finishId && matching.some((v) => v.finish === finishId)) {
    matching = matching.filter((v) => v.finish === finishId);
  }
  if (sizeMm != null && matching.some((v) => v.sizeMm === sizeMm)) {
    matching = matching.filter((v) => v.sizeMm === sizeMm);
  }
  if (!matching.length) {
    return { price: handle.price, currency: handle.currency, exact: true };
  }
  const prices = matching.map((v) => v.price);
  const min = Math.min(...prices);
  const cheapest = matching.find((v) => v.price === min) ?? matching[0]!;
  return {
    price: min,
    currency: cheapest.currency,
    exact: Math.max(...prices) === min,
  };
}
