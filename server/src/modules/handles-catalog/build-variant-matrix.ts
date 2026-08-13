import {
  METADATA_VARIANT_FINISH,
  METADATA_VARIANT_SIZE_MM,
  OPTION_COLOR,
  OPTION_SIZE,
} from "./constants"
import type { HandlesCatalogConfig } from "./parse-config"
import { sizeOptionValue } from "./parse-config"

export type DesiredVariant = {
  title: string
  sku: string
  options: Record<string, string>
  prices: { amount: number; currency_code: string }[]
  metadata: Record<string, string>
  manage_inventory: boolean
}

export function buildDesiredVariants(
  config: HandlesCatalogConfig,
  currencyCode: string
): DesiredVariant[] {
  const out: DesiredVariant[] = []
  // Medusa v2 stores prices in major units (for example, 8600 = ₽8,600).
  const basePrice = config.basePriceMajor

  for (const color of config.colors) {
    for (const sizeMm of config.sizesMm) {
      const sizePrice = config.sizePricesMajor[String(sizeMm)] ?? basePrice
      const sizeLabel = sizeOptionValue(sizeMm)
      const sku = `${config.skuPrefix}-${color.id}-${sizeMm}`.toUpperCase()
      out.push({
        title: `${color.label} / ${sizeLabel}`,
        sku,
        options: {
          [OPTION_COLOR]: color.label,
          [OPTION_SIZE]: sizeLabel,
        },
        prices: [{ amount: sizePrice, currency_code: currencyCode }],
        metadata: {
          [METADATA_VARIANT_FINISH]: color.id,
          [METADATA_VARIANT_SIZE_MM]: String(sizeMm),
        },
        // Stock is intentionally not managed yet. This keeps every generated
        // variant purchasable until the warehouse integration is enabled.
        manage_inventory: false,
      })
    }
  }

  return out
}

export function productOptionsPayload(config: HandlesCatalogConfig) {
  return [
    {
      title: OPTION_COLOR,
      values: config.colors.map((c) => c.label),
    },
    {
      title: OPTION_SIZE,
      values: config.sizesMm.map((mm) => sizeOptionValue(mm)),
    },
  ]
}
