export type Finish = {
  id: string;
  label: string;
  hex: string;
  metalness: number;
  roughness: number;
};

export const FINISHES: Finish[] = [
  { id: "matte-black", label: "Matte Black", hex: "#171717", metalness: 0.15, roughness: 0.82 },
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
  /** Mounting centres (mm) from `handles_size_mm` or Size option */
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
  /** From product metadata `handles_sizes` (mm) */
  availableSizesMm?: number[];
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

export const DEFAULT_CENTRES_MM = [96, 104, 112, 120, 128, 160, 192, 224, 256, 288];

export function centresForHandle(handle: Handle): number[] {
  if (handle.availableSizesMm?.length) return handle.availableSizesMm;
  return DEFAULT_CENTRES_MM;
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

export function uniqueCollectionsFrom(handles: Handle[]) {
  return Array.from(new Set(handles.map((h) => h.collection)));
}

export function getFinish(id: Finish["id"]) {
  return FINISHES.find((f) => f.id === id) ?? {
    ...FINISHES[0]!,
    id,
    label: id,
  };
}
