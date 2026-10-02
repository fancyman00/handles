/**
 * CommonJS runner for production images (no TS declarations beside .js modules).
 *
 *   docker exec handles_medusa_backend npx medusa exec ./src/scripts/apply-catalog-pricing.js
 */
const {
  DEFAULT_COLOR_SIZE_PRICES_RUB,
  DEFAULT_HANDLES_SIZES_MM,
} = require("../modules/handles-catalog/constants")
const {
  serializeColors,
  serializeColorSizePrices,
  serializeSizes,
} = require("../modules/handles-catalog/parse-config")
const {
  syncProductVariants,
} = require("../modules/handles-catalog/sync-product-variants")
const { ContainerRegistrationKeys } = require("@medusajs/framework/utils")

const COLOR_LABELS = {
  "matte-gold": "Золото брашированное",
  "matte-black": "Чёрный брашированный",
  "brushed-silver": "Хром брашированный",
  "matte-white": "Белый матовый",
  "matte-black-premium": "Чёрный матовый",
}

const COLOR_ORDER = [
  "matte-gold",
  "matte-black",
  "brushed-silver",
  "matte-white",
  "matte-black-premium",
]

function rewriteAssetUrl(url) {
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

function parseExistingColors(raw) {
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
        const id = String(item.id ?? "").trim().toLowerCase()
        if (!id) return null
        const label = String(item.label ?? id).trim()
        const textureUrl = String(item.textureUrl ?? "").trim()
        const modelUrl = String(item.modelUrl ?? "").trim()
        return {
          id,
          label,
          ...(textureUrl ? { textureUrl } : {}),
          ...(modelUrl ? { modelUrl } : {}),
        }
      })
      .filter(Boolean)
  } catch {
    return []
  }
}

function buildColors(existing) {
  const byId = new Map(existing.map((color) => [color.id.trim().toLowerCase(), color]))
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

async function applyCatalogPricing({ container }) {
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
    const md = { ...(product.metadata ?? {}) }
    const looksLikeHandle =
      Boolean(md.handles_shape) ||
      Boolean(md.handles_sizes) ||
      Boolean(md.handles_sku_prefix) ||
      Boolean(md.handles_model_url) ||
      Boolean(md.handles_colors)

    if (!looksLikeHandle) continue

    const colors = buildColors(parseExistingColors(md.handles_colors))
    const colorsJson = serializeColors(colors)
    const basePrice = DEFAULT_COLOR_SIZE_PRICES_RUB["matte-black"]?.["196"] ?? 205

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

module.exports = applyCatalogPricing
module.exports.default = applyCatalogPricing
