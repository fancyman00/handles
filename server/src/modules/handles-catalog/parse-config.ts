import {
  DEFAULT_HANDLES_COLORS,
  DEFAULT_HANDLES_SIZES_MM,
  METADATA_BASE_PRICE,
  METADATA_COLORS,
  METADATA_SIZES,
  METADATA_SIZE_PRICES,
  METADATA_SKU_PREFIX,
  type HandlesColorDef,
} from "./constants"

export type HandlesCatalogConfig = {
  colors: HandlesColorDef[]
  sizesMm: number[]
  basePriceMajor: number
  sizePricesMajor: Record<string, number>
  skuPrefix: string
}

function readMetaString(
  md: Record<string, unknown> | null | undefined,
  key: string
): string | undefined {
  if (!md) return undefined
  const v = md[key]
  if (v == null || v === "") return undefined
  return String(v).trim()
}

export function parseColorsFromMetadata(
  md: Record<string, unknown> | null | undefined
): HandlesColorDef[] {
  const raw = readMetaString(md, METADATA_COLORS)
  if (!raw) return [...DEFAULT_HANDLES_COLORS]

  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return [...DEFAULT_HANDLES_COLORS]
    const out: HandlesColorDef[] = []
    for (const item of parsed) {
      if (typeof item === "string") {
        out.push({ id: item.toLowerCase(), label: item })
        continue
      }
      if (item && typeof item === "object") {
        const o = item as Record<string, unknown>
        const id = String(o.id ?? o.value ?? "").trim().toLowerCase()
        const label = String(o.label ?? o.title ?? id).trim()
        const textureUrl = String(o.textureUrl ?? o.texture_url ?? "").trim()
        if (id) out.push({ id, label, ...(textureUrl ? { textureUrl } : {}) })
      }
    }
    return out.length ? out : [...DEFAULT_HANDLES_COLORS]
  } catch {
    return [...DEFAULT_HANDLES_COLORS]
  }
}

export function parseSizesFromMetadata(
  md: Record<string, unknown> | null | undefined
): number[] {
  const raw = readMetaString(md, METADATA_SIZES)
  if (!raw) return [...DEFAULT_HANDLES_SIZES_MM]

  try {
    const parsed = JSON.parse(raw) as unknown
    if (Array.isArray(parsed)) {
      const nums = parsed
        .map((x) => Number(x))
        .filter((n) => Number.isFinite(n) && n > 0)
      return nums.length ? nums : [...DEFAULT_HANDLES_SIZES_MM]
    }
  } catch {
    /* comma-separated fallback */
  }

  const nums = raw
    .split(/[,;\s]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0)

  return nums.length ? nums : [...DEFAULT_HANDLES_SIZES_MM]
}

export function parseCatalogConfig(
  md: Record<string, unknown> | null | undefined,
  fallbackSkuPrefix: string
): HandlesCatalogConfig {
  const colors = parseColorsFromMetadata(md)
  const sizesMm = parseSizesFromMetadata(md)
  const baseRaw = readMetaString(md, METADATA_BASE_PRICE)
  const basePriceMajor = baseRaw ? Number(baseRaw) : 86
  const sizePricesMajor = parseSizePricesFromMetadata(md)
  const skuPrefix =
    readMetaString(md, METADATA_SKU_PREFIX)?.toUpperCase() ||
    fallbackSkuPrefix.toUpperCase()

  return {
    colors,
    sizesMm,
    basePriceMajor: Number.isFinite(basePriceMajor) ? basePriceMajor : 86,
    sizePricesMajor,
    skuPrefix,
  }
}

export function parseSizePricesFromMetadata(
  md: Record<string, unknown> | null | undefined
): Record<string, number> {
  const raw = readMetaString(md, METADATA_SIZE_PRICES)
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {}
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>)
        .map(([size, price]) => [String(Math.round(Number(size))), Number(price)] as const)
        .filter(([size, price]) => Number(size) > 0 && Number.isFinite(price) && price > 0)
    )
  } catch {
    return {}
  }
}

export function serializeSizePrices(prices: Record<string, number>): string {
  return JSON.stringify(prices)
}

export function serializeColors(colors: HandlesColorDef[]): string {
  return JSON.stringify(colors)
}

export function serializeSizes(sizesMm: number[]): string {
  return JSON.stringify(sizesMm)
}

export function sizeOptionValue(mm: number): string {
  return `${mm} mm`
}

export function parseSizeFromOptionValue(value: string): number | undefined {
  const n = Number(String(value).replace(/[^\d.]/g, ""))
  return Number.isFinite(n) && n > 0 ? Math.round(n) : undefined
}
