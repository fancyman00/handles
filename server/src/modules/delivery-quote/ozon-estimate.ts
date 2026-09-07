import { MedusaError } from "@medusajs/framework/utils"
import type { OzonDeliveryClient, OzonDeliveryOptions } from "../ozon-fulfillment/client"
import {
  extractOzonQuote,
  resolveOzonSkuMap,
  resolveOzonWarehouseId,
  type OzonQuoteSelection,
} from "../ozon-fulfillment/helpers"

export type OzonQuoteItem = {
  sku?: string
  quantity?: number | string
  ozon_sku?: number | string
  metadata?: Record<string, unknown>
}

export type OzonDeliveryQuoteInput = {
  delivery_type?: "pickup" | "courier"
  map_point_id?: number | string
  city?: string
  address?: string
  postal_code?: string
  items: OzonQuoteItem[]
}

export type OzonDeliveryQuoteResult = OzonQuoteSelection & {
  quoted_amount: number
  pricing_source: "ozon"
  manual_fulfillment: true
  delivery_type: "pickup" | "courier"
  map_point_id?: number
}

/** Ozon Logistics checkout quote — native tariff for PVZ/courier (manual ship, no order create). */
export async function quoteOzonDeliveryEstimate(
  client: OzonDeliveryClient,
  options: OzonDeliveryOptions,
  input: OzonDeliveryQuoteInput
): Promise<OzonDeliveryQuoteResult> {
  const deliveryType = input.delivery_type === "courier" ? "courier" : "pickup"
  const mapPointId = positiveInteger(input.map_point_id)

  if (deliveryType === "pickup" && !mapPointId) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "map_point_id is required for Ozon PVZ quote."
    )
  }
  if (
    deliveryType === "courier" &&
    (!stringValue(input.city) || !stringValue(input.address))
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "City and address are required for Ozon courier quote."
    )
  }
  if (!input.items.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Cart items are required for Ozon quote."
    )
  }

  const warehouseId = await resolveOzonWarehouseId(client, options)
  const ozonItems = await resolveOzonCheckoutItems(client, options, input.items)

  const response = await client.deliveryCheckout({
    delivery_schema: "FBS",
    warehouse_id: warehouseId,
    items: ozonItems,
    delivery:
      deliveryType === "pickup"
        ? { pick_up: { map_point_id: mapPointId } }
        : {
            courier: {
              address: [input.postal_code, input.city, input.address]
                .map(stringValue)
                .filter(Boolean)
                .join(", "),
              city: stringValue(input.city),
              country: "RU",
            },
          },
  })

  const quote = extractOzonQuote(response, deliveryType === "pickup" ? "PVZ" : "COURIER")
  if (!quote) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Ozon не вернул доступный вариант доставки для выбранного адреса или ПВЗ."
    )
  }

  return {
    ...quote,
    warehouse_id: quote.warehouse_id || warehouseId,
    quoted_amount: quote.amount,
    pricing_source: "ozon",
    manual_fulfillment: true,
    delivery_type: deliveryType,
    map_point_id: mapPointId || undefined,
  }
}

export function mapOzonQuoteError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  if (/Ozon SKU|offer_id|OZON_QUOTE_SKU/i.test(message)) {
    return message
  }
  return message.replace(/^Ozon Delivery \d+:\s*/i, "Ozon: ")
}

async function resolveOzonCheckoutItems(
  client: OzonDeliveryClient,
  options: OzonDeliveryOptions,
  items: OzonQuoteItem[]
) {
  const skuMap = await resolveOzonSkuMap(
    client,
    items.map((item) => ({
      sku: item.sku,
      ozon_sku: item.ozon_sku,
      metadata: item.metadata,
    }))
  )

  const mapped = items
    .map((item) => {
      const offer = stringValue(item.sku).toUpperCase()
      const sku =
        positiveInteger(item.ozon_sku) ||
        positiveInteger(item.metadata?.ozon_sku) ||
        skuMap.get(offer) ||
        0
      if (!sku) return null
      return {
        sku,
        quantity: Math.max(1, Math.round(numberValue(item.quantity, 1))),
      }
    })
    .filter((row): row is { sku: number; quantity: number } => Boolean(row))

  if (mapped.length === items.filter((item) => stringValue(item.sku)).length) {
    return mapped
  }

  const quoteSku = await resolveQuoteSku(client, options)
  if (!quoteSku) {
    const sample = stringValue(items.find((item) => item.sku)?.sku) || "HANDLES-…"
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Ozon SKU не найден для артикула ${sample}. Создайте карточку в Ozon с тем же offer_id, задайте metadata.ozon_sku или OZON_QUOTE_SKU — служебный SKU для расчёта доставки.`
    )
  }

  return [{ sku: quoteSku, quantity: 1 }]
}

async function resolveQuoteSku(client: OzonDeliveryClient, options: OzonDeliveryOptions) {
  const raw = stringValue(process.env.OZON_QUOTE_SKU)
  if (!raw) return 0

  const asNumber = positiveInteger(raw)
  if (asNumber) return asNumber

  const response = await client.productInfoList({ offer_id: [raw] })
  const rows = collectProductRows(response)
  for (const row of rows) {
    const sku = positiveInteger(row.sku ?? row.ozon_sku ?? row.product_id)
    if (sku) return sku
  }

  if (options.warehouseId) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `OZON_QUOTE_SKU=${raw}: товар не найден в кабинете Ozon.`
    )
  }
  return 0
}

function collectProductRows(response: Record<string, unknown>) {
  const buckets = ["items", "result", "products"] as const
  for (const key of buckets) {
    const value = response[key]
    if (Array.isArray(value)) return value as Record<string, unknown>[]
  }
  return []
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value)
}

function numberValue(value: unknown, fallback = 0) {
  const result = Number(value)
  return Number.isFinite(result) ? result : fallback
}

function positiveInteger(value: unknown) {
  const result = Number(value)
  return Number.isSafeInteger(result) && result > 0 ? result : 0
}
