export type Finish = {
  id: "brass" | "bronze" | "copper" | "oxide" | "rust" | "bone";
  label: string;
  hex: string;
  metalness: number;
  roughness: number;
};

export const FINISHES: Finish[] = [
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
  thumbnailUrl?: string | null;
  medusaProductId?: string;
  /** Plain text for SEO / PDP when i18n copy is absent */
  description?: string | null;
  manifestoQuote?: string | null;
};

export const HANDLES: Handle[] = [
  {
    slug: "meridian-01",
    name: "Meridian 01",
    collection: "Architectonics",
    designer: "Sora Alvén",
    year: 2026,
    price: 86,
    currency: "EUR",
    shape: "knurled-cylinder",
    finish: "brass",
    dimensions: { length: 96, width: 16, projection: 30 },
    weight: 78,
    edition: null,
    madeIn: "Malmö, Sweden",
    leadDays: 5,
    materials: ["Solid brass CW614N", "Beeswax", "Steel M4 threaded insert"],
    tags: ["minimal", "drawer", "cabinet"],
    feature: true,
  },
  {
    slug: "crescent-lune",
    name: "Crescent Lune",
    collection: "Nocturnes",
    designer: "Isolde Meyer",
    year: 2025,
    price: 148,
    currency: "EUR",
    shape: "arc-bow",
    finish: "bronze",
    dimensions: { length: 168, width: 22, projection: 38 },
    weight: 212,
    edition: "Edition of 400",
    madeIn: "Brescia, Italy",
    leadDays: 9,
    materials: ["Silicon bronze CuSi3", "Oil-rubbed finish", "Brass mounting bolts"],
    tags: ["editorial", "wardrobe", "signature"],
    feature: true,
  },
  {
    slug: "ogham-iii",
    name: "Ogham III",
    collection: "Glyphs",
    designer: "Fiadh O'Connell",
    year: 2024,
    price: 62,
    currency: "EUR",
    shape: "ribbed-finger-pull",
    finish: "copper",
    dimensions: { length: 128, width: 18, projection: 12 },
    weight: 96,
    edition: null,
    madeIn: "Cork, Ireland",
    leadDays: 6,
    materials: ["Solid copper", "Hand-hammered flanks", "Steel anchors"],
    tags: ["tactile", "drawer", "sculptural"],
    feature: true,
  },
  {
    slug: "pebble-volta",
    name: "Pebble Volta",
    collection: "Riverbed",
    designer: "Haruto Mita",
    year: 2025,
    price: 54,
    currency: "EUR",
    shape: "sphere-knob",
    finish: "oxide",
    dimensions: { length: 28, width: 28, projection: 30 },
    weight: 48,
    edition: null,
    madeIn: "Kanazawa, Japan",
    leadDays: 10,
    materials: ["Lost-wax cast copper", "Patinated oxide", "Stainless post"],
    tags: ["organic", "cabinet", "artisan"],
  },
  {
    slug: "kern-bar",
    name: "Kern Bar",
    collection: "Architectonics",
    designer: "Sora Alvén",
    year: 2026,
    price: 124,
    currency: "EUR",
    shape: "architectural-bar",
    finish: "brass",
    dimensions: { length: 256, width: 14, projection: 30 },
    weight: 184,
    edition: null,
    madeIn: "Malmö, Sweden",
    leadDays: 5,
    materials: ["Solid brass CW614N", "Chamfered terminals", "M4 bolts"],
    tags: ["kitchen", "long", "architectural"],
  },
  {
    slug: "tearline",
    name: "Tearline",
    collection: "Nocturnes",
    designer: "Isolde Meyer",
    year: 2024,
    price: 98,
    currency: "EUR",
    shape: "teardrop-pull",
    finish: "rust",
    dimensions: { length: 82, width: 22, projection: 28 },
    weight: 124,
    edition: "Edition of 250",
    madeIn: "Brescia, Italy",
    leadDays: 9,
    materials: ["Cast iron", "Arrested rust finish", "Tung oil seal"],
    tags: ["signature", "wardrobe", "editorial"],
  },
  {
    slug: "helix-9",
    name: "Helix 9",
    collection: "Rotations",
    designer: "Elif Kaya",
    year: 2025,
    price: 72,
    currency: "EUR",
    shape: "knurled-cylinder",
    finish: "bone",
    dimensions: { length: 64, width: 18, projection: 30 },
    weight: 24,
    edition: null,
    madeIn: "Istanbul, Türkiye",
    leadDays: 8,
    materials: ["Porcelain slip-cast", "Unglazed matte", "Brass insert"],
    tags: ["tactile", "bedroom", "warm"],
  },
  {
    slug: "carve-mu",
    name: "Carve μ",
    collection: "Glyphs",
    designer: "Fiadh O'Connell",
    year: 2026,
    price: 168,
    currency: "EUR",
    shape: "carved-nub",
    finish: "bronze",
    dimensions: { length: 46, width: 22, projection: 34 },
    weight: 138,
    edition: "Edition of 180",
    madeIn: "Cork, Ireland",
    leadDays: 12,
    materials: ["Silicon bronze", "Hand-carved", "Steel anchor"],
    tags: ["sculptural", "artisan", "signature"],
  },
];

export const COLLECTIONS = Array.from(
  new Set(HANDLES.map((h) => h.collection))
);

export const TAGS = Array.from(new Set(HANDLES.flatMap((h) => h.tags)));

export function uniqueCollectionsFrom(handles: Handle[]) {
  return Array.from(new Set(handles.map((h) => h.collection)));
}

export function getHandle(slug: string) {
  return HANDLES.find((h) => h.slug === slug);
}

export function getFinish(id: Finish["id"]) {
  return FINISHES.find((f) => f.id === id)!;
}
