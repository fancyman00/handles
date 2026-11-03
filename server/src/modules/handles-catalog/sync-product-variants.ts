import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  batchProductVariantsWorkflow,
  createProductsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  buildDesiredVariants,
  productOptionsPayload,
} from "./build-variant-matrix"
import {
  DEFAULT_HANDLES_MOUNTING,
  METADATA_MOUNTING,
  parseMountingFromMetadata,
  serializeMounting,
} from "./mounting-guide"
import { parseCatalogConfig, serializeColors, serializeSizes } from "./parse-config"
import { syncCurrency } from "./variant-prices"
import { syncVariantThumbnails } from "./variant-thumbnails"

type AdminProduct = {
  id: string
  handle?: string | null
  title?: string | null
  metadata?: Record<string, unknown> | null
  variants?: {
    id: string
    sku?: string | null
    options?: { value?: string; option?: { title?: string } }[]
  }[]
}

export type SyncVariantsResult = {
  created: number
  updated: number
  deleted: number
  total: number
}

export async function syncProductVariants(
  container: MedusaContainer,
  productId: string,
  overrides?: {
    colorsJson?: string
    sizesJson?: string
    basePriceMajor?: number
    sizePricesJson?: string
    colorSizePricesJson?: string
    skuPrefix?: string
    metadata?: Record<string, string>
  }
): Promise<SyncVariantsResult> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const { data: products } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "handle",
      "title",
      "metadata",
      "variants.id",
      "variants.sku",
      "variants.options.*",
      "variants.options.option.*",
    ],
    filters: { id: productId },
  })

  const product = products?.[0] as AdminProduct | undefined
  if (!product) {
    throw new Error(`Product ${productId} not found.`)
  }

  const md = { ...(product.metadata ?? {}) } as Record<string, unknown>
  if (overrides?.metadata) Object.assign(md, overrides.metadata)
  if (overrides?.colorsJson) md.handles_colors = overrides.colorsJson
  if (overrides?.sizesJson) md.handles_sizes = overrides.sizesJson
  if (overrides?.basePriceMajor != null) {
    md.handles_base_price = String(overrides.basePriceMajor)
  }
  if (overrides?.sizePricesJson) md.handles_size_prices = overrides.sizePricesJson
  if (overrides?.colorSizePricesJson) {
    md.handles_color_size_prices = overrides.colorSizePricesJson
  }
  if (overrides?.skuPrefix) md.handles_sku_prefix = overrides.skuPrefix

  // Always persist the length→fastening cheat sheet on the product.
  const mounting = parseMountingFromMetadata(md)
  md[METADATA_MOUNTING] = serializeMounting(
    mounting.length ? mounting : [...DEFAULT_HANDLES_MOUNTING]
  )

  const handleSlug = (product.handle ?? "HANDLE").replace(/[^a-z0-9-]/gi, "-")
  const config = parseCatalogConfig(md, handleSlug)
  const currency = syncCurrency()

  const desired = buildDesiredVariants(config, currency)
  const existing = product.variants ?? []

  const desiredBySku = new Map(desired.map((d) => [d.sku, d]))
  const existingBySku = new Map(
    existing
      .filter((v) => v.sku)
      .map((v) => [String(v.sku).toUpperCase(), v])
  )

  const toCreate = desired.filter((d) => !existingBySku.has(d.sku))
  const toUpdate = desired
    .filter((d) => existingBySku.has(d.sku))
    .map((d) => {
      const v = existingBySku.get(d.sku)!
      return {
        id: v.id,
        title: d.title,
        sku: d.sku,
        options: d.options,
        prices: d.prices,
        metadata: d.metadata,
        manage_inventory: d.manage_inventory,
      }
    })

  const desiredSkus = new Set(desired.map((d) => d.sku))
  const toDelete = existing
    .filter((v) => !v.sku || !desiredSkus.has(String(v.sku).toUpperCase()))
    .map((v) => v.id)

  await updateProductsWorkflow(container).run({
    input: {
      selector: { id: productId },
      update: {
        metadata: md,
        options: productOptionsPayload(config),
      },
    },
  })

  if (toCreate.length || toUpdate.length || toDelete.length) {
    await batchProductVariantsWorkflow(container).run({
      input: {
        create: toCreate.map((c) => ({ ...c, product_id: productId })),
        update: toUpdate.map((u) => ({ ...u, product_id: productId })),
        delete: toDelete,
      },
    })
  }

  // Photo tags may have changed with this save: re-point variant thumbnails.
  try {
    await syncVariantThumbnails(container)
  } catch (error) {
    logger.warn(`Variant photos: sync failed — ${error instanceof Error ? error.message : error}`)
  }

  logger.info(
    `Handles catalog sync for ${productId}: +${toCreate.length} ~${toUpdate.length} -${toDelete.length}`
  )

  return {
    created: toCreate.length,
    updated: toUpdate.length,
    deleted: toDelete.length,
    total: desired.length,
  }
}

export type SeedHandleProduct = {
  title: string
  handle: string
  description?: string
  metadata: Record<string, unknown>
  weight?: number
  thumbnail?: string
  images?: { url: string }[]
}

// The storefront uses products created in Admin. Keeping this list empty prevents
// demo products from reappearing when the optional seed script is run.
export const SEED_HANDLE_PRODUCTS: SeedHandleProduct[] = []

export async function seedHandlesCatalog(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const salesChannelModule = container.resolve(Modules.SALES_CHANNEL)
  const fulfillmentModule = container.resolve(Modules.FULFILLMENT)

  if (!SEED_HANDLE_PRODUCTS.length) {
    logger.info("Handles seed: no demo products configured.")
    return
  }

  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
    filters: {
      handle: SEED_HANDLE_PRODUCTS.map((p) => p.handle),
    },
  })

  const existingHandles = new Set(
    (existingProducts ?? []).map((p: { handle?: string }) => p.handle)
  )

  const salesChannels = await salesChannelModule.listSalesChannels({}, { take: 1 })
  const salesChannelId = salesChannels[0]?.id
  if (!salesChannelId) {
    throw new Error("No sales channel found. Run default Medusa setup first.")
  }

  const shippingProfiles = await fulfillmentModule.listShippingProfiles({
    type: "default",
  })
  const shippingProfileId = shippingProfiles[0]?.id
  if (!shippingProfileId) {
    throw new Error("No default shipping profile found.")
  }

  const currency = syncCurrency()

  const toCreate = SEED_HANDLE_PRODUCTS.filter(
    (p) => !existingHandles.has(p.handle)
  )

  if (!toCreate.length) {
    logger.info("Handles seed: products already exist, syncing variants only.")
    for (const p of SEED_HANDLE_PRODUCTS) {
      const row = (existingProducts ?? []).find(
        (e: { handle?: string }) => e.handle === p.handle
      )
      if (row?.id) {
        await syncProductVariants(container, row.id)
      }
    }
    return
  }

  const productsInput = toCreate.map((p) => {
    const md = {
      ...p.metadata,
      handles_colors: serializeColors(
        parseCatalogConfig(p.metadata, p.handle).colors
      ),
      handles_sizes: serializeSizes(
        parseCatalogConfig(p.metadata, p.handle).sizesMm
      ),
    }
    const config = parseCatalogConfig(md, p.handle)

    return {
      title: p.title,
      handle: p.handle,
      description: p.description,
      weight: p.weight,
      thumbnail: p.thumbnail,
      images: p.images,
      status: ProductStatus.PUBLISHED,
      shipping_profile_id: shippingProfileId,
      metadata: md,
      options: productOptionsPayload(config),
      variants: buildDesiredVariants(config, currency),
      sales_channels: [{ id: salesChannelId }],
    }
  })

  const { result } = await createProductsWorkflow(container).run({
    input: { products: productsInput },
  })

  logger.info(`Handles seed: created ${result.length} product(s).`)
}
