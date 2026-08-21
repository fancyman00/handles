/** Medusa product option titles — must match variant `options` keys. */
export const OPTION_COLOR = "Color"
export const OPTION_SIZE = "Size"

export type HandlesColorDef = {
  id: string
  label: string
  /** Optional uploaded texture used by the storefront 3D material. */
  textureUrl?: string
}

export const DEFAULT_HANDLES_COLORS: HandlesColorDef[] = [
  { id: "brass", label: "Brass" },
  { id: "bronze", label: "Bronze" },
  { id: "copper", label: "Copper" },
]

/** Overall handle lengths (mm) offered as Size option values. */
export const DEFAULT_HANDLES_SIZES_MM = [
  146, 196, 296, 396, 496, 596, 800, 1000, 1180,
] as const

export const METADATA_COLORS = "handles_colors"
export const METADATA_SIZES = "handles_sizes"
export const METADATA_BASE_PRICE = "handles_base_price"
export const METADATA_SIZE_PRICES = "handles_size_prices"
export const METADATA_SKU_PREFIX = "handles_sku_prefix"
export const METADATA_VARIANT_FINISH = "handles_finish"
export const METADATA_VARIANT_SIZE_MM = "handles_size_mm"

export {
  DEFAULT_HANDLES_MOUNTING,
  METADATA_MOUNTING,
  parseMountingFromMetadata,
  serializeMounting,
  type HandleMountingEntry,
} from "./mounting-guide"
