import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  METADATA_SKU_PREFIX,
  METADATA_VARIANT_FINISH,
  METADATA_VARIANT_SIZE_MM,
} from "./constants"

export type VariantPriceRow = {
  variantId: string
  sku: string | null
  colorId: string | null
  sizeMm: number | null
  /** Current plain (rule-less) price in the sync currency, major units. */
  amount: number | null
}

export type VariantPricesResult = {
  currency: string
  variants: VariantPriceRow[]
}

export function syncCurrency(): string {
  return process.env.HANDLES_DEFAULT_CURRENCY?.toLowerCase() || "eur"
}

type PriceRow = {
  amount?: number | null
  currency_code?: string | null
  rules_count?: number | null
  price_rules?: unknown[] | null
  price_list_id?: string | null
}

type VariantRow = {
  id: string
  sku?: string | null
  metadata?: Record<string, unknown> | null
  prices?: PriceRow[] | null
}

/** Parse `PREFIX-color-id-196` back into its color id and size. */
function parseSku(
  sku: string | null | undefined,
  skuPrefix: string
): { colorId: string | null; sizeMm: number | null } {
  if (!sku) return { colorId: null, sizeMm: null }
  const upper = sku.toUpperCase()
  const prefix = `${skuPrefix.toUpperCase()}-`
  const rest = upper.startsWith(prefix) ? sku.slice(prefix.length) : sku
  const cut = rest.lastIndexOf("-")
  if (cut <= 0) return { colorId: null, sizeMm: null }
  const size = Number(rest.slice(cut + 1))
  return {
    colorId: rest.slice(0, cut).toLowerCase() || null,
    sizeMm: Number.isFinite(size) && size > 0 ? Math.round(size) : null,
  }
}

/**
 * What every variant of a product currently sells for, whichever screen it
 * was priced on — the handles widget or the standard Medusa price editor.
 */
export async function listVariantPrices(
  container: MedusaContainer,
  productId: string
): Promise<VariantPricesResult> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const currency = syncCurrency()

  const { data: products } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "handle",
      "metadata",
      "variants.id",
      "variants.sku",
      "variants.metadata",
      "variants.prices.*",
    ],
    filters: { id: productId },
  })

  const product = products?.[0] as
    | { handle?: string | null; metadata?: Record<string, unknown> | null; variants?: VariantRow[] }
    | undefined
  if (!product) {
    throw new Error(`Product ${productId} not found.`)
  }

  const md = product.metadata ?? {}
  const skuPrefix = String(md[METADATA_SKU_PREFIX] ?? product.handle ?? "HANDLE")

  const variants = (product.variants ?? []).map((variant): VariantPriceRow => {
    const vmd = variant.metadata ?? {}
    const fromSku = parseSku(variant.sku, skuPrefix)
    const finish = String(vmd[METADATA_VARIANT_FINISH] ?? "").trim().toLowerCase()
    const size = Number(vmd[METADATA_VARIANT_SIZE_MM])

    // Price lists and region/customer-group rules are promotions on top of the
    // base price; the grid edits the base price only.
    const plain = (variant.prices ?? []).filter(
      (price) =>
        !price.price_list_id &&
        !(price.rules_count ?? 0) &&
        !(price.price_rules?.length ?? 0)
    )
    const price =
      plain.find((p) => p.currency_code?.toLowerCase() === currency) ?? null

    return {
      variantId: variant.id,
      sku: variant.sku ?? null,
      colorId: finish || fromSku.colorId,
      sizeMm: Number.isFinite(size) && size > 0 ? Math.round(size) : fromSku.sizeMm,
      amount:
        price?.amount != null && Number.isFinite(Number(price.amount))
          ? Number(price.amount)
          : null,
    }
  })

  return { currency, variants }
}
