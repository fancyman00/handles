// @ts-nocheck
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  DEFAULT_COLOR_SIZE_PRICES_RUB,
  DEFAULT_HANDLES_SIZES_MM,
  type HandlesColorDef,
} from "../modules/handles-catalog/constants"
import {
  serializeColors,
  serializeColorSizePrices,
  serializeSizes,
} from "../modules/handles-catalog/parse-config"
import { syncProductVariants } from "../modules/handles-catalog/sync-product-variants"

const COLOR_LABELS: Record<string, string> = {
  "matte-gold": "Золото брашированное",
  "matte-black": "Чёрный брашированный",
  "brushed-silver": "Хром",
  "matte-white": "Белый",
  "matte-black-premium": "Чёрный шагрень",
}

const COLOR_ORDER = [
  "matte-gold",
  "matte-black",
  "brushed-silver",
  "matte-white",
  "matte-black-premium",
] as const

function rewriteAssetUrl(url: string | undefined): string | undefined {
  if (!url) return undefined
  const marker = "/static/uploads/"
  const idx = url.indexOf(marker)
  if (idx < 0) return url
  const asset = url.slice(idx)
  const backend = (
    process.env.MEDUSA_BACKEND_URL ||
    process.env.VITE_BACKEND_URL ||
    ""
  ).replace(/\/$/, "")
  return backend ? `${backend}${asset}` : asset
}

function buildColors(existing: HandlesColorDef[]): HandlesColorDef[] {
  const byId = new Map(
    existing.map((color) => [color.id.trim().toLowerCase(), color] as const)
  )
  const blackTexture = rewriteAssetUrl(byId.get("matte-black")?.textureUrl)

  return COLOR_ORDER.map((id) => {
    const prev = byId.get(id)
    const textureUrl =
      id === "matte-black-premium"
        ? rewriteAssetUrl(prev?.textureUrl) || blackTexture
        : rewriteAssetUrl(prev?.textureUrl)
    const modelUrl = rewriteAssetUrl(prev?.modelUrl)
    return {
      id,
      label: COLOR_LABELS[id] ?? prev?.label ?? id,
      ...(textureUrl ? { textureUrl } : {}),
      ...(modelUrl ? { modelUrl } : {}),
    }
  })
}

function parseExistingColors(raw: unknown): HandlesColorDef[] {
  if (raw == null || raw === "") return []
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((item) => {
        if (typeof item === "string") {
          return { id: item.toLowerCase(), label: item }
        }
        if (!item || typeof item !== "object") return null
        const o = item as Record<string, unknown>
        const id = String(o.id ?? "").trim().toLowerCase()
        if (!id) return null
        const label = String(o.label ?? id).trim()
        const textureUrl = String(o.textureUrl ?? "").trim()
        const modelUrl = String(o.modelUrl ?? "").trim()
        return {
          id,
          label,
          ...(textureUrl ? { textureUrl } : {}),
          ...(modelUrl ? { modelUrl } : {}),
        }
      })
      .filter((item): item is HandlesColorDef => Boolean(item))
  } catch {
    return []
  }
}

/**
 * Apply LONSO colour × size price list to every handle product and sync variants.
 *
 *   cd server && npm run seed:pricing
 */
export default async function applyCatalogPricing({ container }: ExecArgs) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "title", "metadata"],
  })

  const sizesJson = serializeSizes([...DEFAULT_HANDLES_SIZES_MM])
  const colorSizePricesJson = serializeColorSizePrices(DEFAULT_COLOR_SIZE_PRICES_RUB)
  let updated = 0

  for (const product of products ?? []) {
    const md = { ...((product.metadata ?? {}) as Record<string, unknown>) }
    const looksLikeHandle =
      Boolean(md.handles_shape) ||
      Boolean(md.handles_sizes) ||
      Boolean(md.handles_sku_prefix) ||
      Boolean(md.handles_model_url) ||
      Boolean(md.handles_colors)

    if (!looksLikeHandle) continue

    const colors = buildColors(parseExistingColors(md.handles_colors))
    const colorsJson = serializeColors(colors)
    const basePrice =
      DEFAULT_COLOR_SIZE_PRICES_RUB["matte-black"]?.["196"] ?? 205

    const result = await syncProductVariants(container, product.id, {
      colorsJson,
      sizesJson,
      basePriceMajor: basePrice,
      colorSizePricesJson,
      skuPrefix:
        String(md.handles_sku_prefix ?? product.handle ?? "HANDLE")
          .trim()
          .toUpperCase() || "HANDLE",
      metadata: {
        handles_finish: String(md.handles_finish ?? "matte-black"),
      },
    })

    updated += 1
    logger.info(
      `Pricing → ${product.handle ?? product.id}: ${result.total} variants (+${result.created}/~${result.updated}/-${result.deleted})`
    )
  }

  logger.info(`Catalog pricing finished. Updated ${updated} product(s).`)
}
