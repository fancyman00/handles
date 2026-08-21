import type { HandleMountingEntry } from "@/lib/handle-mounting";

export type Finish = {
  id: string;
  label: string;
  hex: string;
  metalness: number;
  roughness: number;
};

export const FINISHES: Finish[] = [
  { id: "matte-black", label: "Matte Black", hex: "#171717", metalness: 0.15, roughness: 0.82 },
  {
    id: "matte-black-premium",
    label: "Matte Black Premium",
    hex: "#171717",
    metalness: 0.15,
    roughness: 0.82,
  },
  { id: "matte-white", label: "Matte White", hex: "#e8e5dd", metalness: 0.05, roughness: 0.78 },
  { id: "matte-gold", label: "Matte Gold", hex: "#b49756", metalness: 0.82, roughness: 0.48 },
  { id: "brushed-silver", label: "Brushed Silver", hex: "#aeb2b2", metalness: 0.92, roughness: 0.38 },
  { id: "brass", label: "Unlacquered Brass", hex: "#c8a561", metalness: 0.95, roughness: 0.28 },
  { id: "bronze", label: "Oil-rubbed Bronze", hex: "#5a4332", metalness: 0.85, roughness: 0.45 },
  { id: "copper", label: "Hand-hammered Copper", hex: "#c07a4b", metalness: 0.92, roughness: 0.38 },
  { id: "oxide", label: "Verdigris Oxide", hex: "#6b8779", metalness: 0.4, roughness: 0.7 },
  { id: "rust", label: "Patinated Iron", hex: "#8a3b27", metalness: 0.55, roughness: 0.85 },
  { id: "bone", label: "Ceramic Bone", hex: "#e9dfcd", metalness: 0.1, roughness: 0.6 },
];

export type HandleShape =
  | "knurled-cylinder"
  | "teardrop-pull"
  | "arc-bow"
  | "sphere-knob"
  | "ribbed-finger-pull"
  | "architectural-bar"
  | "carved-nub";

export type HandleColorOption = {
  id: Finish["id"];
  label: string;
  textureUrl?: string;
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
  madeIn: string;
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
    if (exact) return exact;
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
