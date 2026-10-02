/** Medusa product option titles — must match variant `options` keys. */
export const OPTION_COLOR = "Color"
export const OPTION_SIZE = "Size"

export type HandlesColorDef = {
  id: string
  label: string
  /** Optional swatch image for color chips (not applied onto the 3D mesh). */
  textureUrl?: string
  /** Per-finish GLB stored in Medusa uploads. */
  modelUrl?: string
}

/** Storefront catalogue finishes; ids match the storefront's CATALOG_FINISH_IDS. Matte black and white are the powder-coated premium series. */
export const DEFAULT_HANDLES_COLORS: HandlesColorDef[] = [
  { id: "matte-gold", label: "Золото брашированное" },
  { id: "matte-black", label: "Чёрный брашированный" },
  { id: "brushed-silver", label: "Хром брашированный" },
  { id: "matte-white", label: "Белый матовый" },
  { id: "matte-black-premium", label: "Чёрный матовый" },
]

export const HANDLES_COLOR_LABELS: Record<string, string> = Object.fromEntries(
  DEFAULT_HANDLES_COLORS.map((color) => [color.id, color.label])
)

/** Overall handle lengths (mm) offered as Size option values. */
export const DEFAULT_HANDLES_SIZES_MM = [
  146, 196, 296, 396, 496, 596, 800, 1000, 1180,
] as const

export const METADATA_COLORS = "handles_colors"
export const METADATA_SIZES = "handles_sizes"
export const METADATA_BASE_PRICE = "handles_base_price"
export const METADATA_SIZE_PRICES = "handles_size_prices"
/** Nested map: `{ [colorId]: { [sizeMm]: priceMajor } }`. */
export const METADATA_COLOR_SIZE_PRICES = "handles_color_size_prices"
export const METADATA_SKU_PREFIX = "handles_sku_prefix"
export const METADATA_VARIANT_FINISH = "handles_finish"
export const METADATA_VARIANT_SIZE_MM = "handles_size_mm"

/** Catalogue price list (RUB, major units) — color × length. */
export const DEFAULT_COLOR_SIZE_PRICES_RUB: Record<
  string,
  Record<string, number>
> = {
  "matte-gold": {
    "146": 184,
    "196": 216,
    "296": 296,
    "396": 412,
    "496": 502,
    "596": 561,
    "800": 691,
    "1000": 813,
    "1180": 1002,
  },
  "matte-black": {
    "146": 175,
    "196": 205,
    "296": 281,
    "396": 391,
    "496": 477,
    "596": 533,
    "800": 656,
    "1000": 772,
    "1180": 952,
  },
  "brushed-silver": {
    "146": 203,
    "196": 237,
    "296": 325,
    "396": 453,
    "496": 552,
    "596": 617,
    "800": 760,
    "1000": 894,
    "1180": 1102,
  },
  "matte-white": {
    "146": 274,
    "196": 306,
    "296": 386,
    "396": 542,
    "496": 632,
    "596": 691,
    "800": 821,
    "1000": 943,
    "1180": 1132,
  },
  "matte-black-premium": {
    "146": 274,
    "196": 306,
    "296": 386,
    "396": 542,
    "496": 632,
    "596": 691,
    "800": 821,
    "1000": 943,
    "1180": 1132,
  },
}

export {
  DEFAULT_HANDLES_MOUNTING,
  METADATA_MOUNTING,
  parseMountingFromMetadata,
  serializeMounting,
  type HandleMountingEntry,
} from "./mounting-guide"
