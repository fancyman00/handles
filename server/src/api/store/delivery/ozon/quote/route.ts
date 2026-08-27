import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  OzonDeliveryClient,
  ozonDeliveryEnabledFromEnv,
  ozonOptionsFromEnv,
} from "../../../../../modules/ozon-fulfillment/client"
import {
  extractOzonQuote,
  resolveOzonSkuMap,
  resolveOzonWarehouseId,
} from "../../../../../modules/ozon-fulfillment/helpers"

type QuoteItem = {
  sku?: string
  quantity?: number
  ozon_sku?: number | string
  metadata?: Record<string, unknown>
}

type QuoteBody = {
  delivery_type?: "pickup" | "courier"
  map_point_id?: number | string
  city?: string
  address?: string
  postal_code?: string
  items?: QuoteItem[]
}

export async function POST(req: MedusaRequest<QuoteBody>, res: MedusaResponse) {
  if (!ozonDeliveryEnabledFromEnv()) {
    return res.status(404).json({ message: "Ozon Delivery is disabled." })
  }

  const deliveryType =
    req.body?.delivery_type === "courier" ? "courier" : "pickup"
  const mapPointId = positiveInteger(req.body?.map_point_id)
  if (deliveryType === "pickup" && !mapPointId) {
    return res.status(400).json({ message: "map_point_id is required." })
  }
  if (
    deliveryType === "courier" &&
    (!String(req.body?.city ?? "").trim() || !String(req.body?.address ?? "").trim())
  ) {
    return res.status(400).json({ message: "City and address are required." })
  }

  const items = Array.isArray(req.body?.items) ? req.body.items : []
  if (!items.length) {
    return res.status(400).json({ message: "Cart items are required." })
  }

  try {
    const options = ozonOptionsFromEnv()
    const client = new OzonDeliveryClient(options)
    const warehouseId = await resolveOzonWarehouseId(client, options)
    const skuMap = await resolveOzonSkuMap(
      client,
      items.map((item) => ({
        sku: item.sku,
        ozon_sku: item.ozon_sku,
        metadata: item.metadata,
      }))
    )

    const ozonItems = items.map((item) => {
      const offer = String(item.sku ?? "").trim()
      const sku =
        positiveInteger(item.ozon_sku) ||
        positiveInteger(item.metadata?.ozon_sku) ||
        skuMap.get(offer.toUpperCase()) ||
        0
      if (!sku) {
        throw new Error(
          `Ozon SKU не найден для артикула ${offer || "(пусто)"}. Создайте карточку в кабинете Ozon с тем же offer_id.`
        )
      }
      return {
        sku,
        quantity: Math.max(1, Math.round(Number(item.quantity) || 1)),
      }
    })

    const response = await client.deliveryCheckout({
      delivery_schema: "FBS",
      warehouse_id: warehouseId,
      items: ozonItems,
      delivery:
        deliveryType === "pickup"
          ? { pick_up: { map_point_id: mapPointId } }
          : {
              courier: {
                address: [
                  req.body?.postal_code,
                  req.body?.city,
                  req.body?.address,
                ]
                  .map((value) => String(value ?? "").trim())
                  .filter(Boolean)
                  .join(", "),
                city: String(req.body?.city ?? "").trim(),
                country: "RU",
              },
            },
    })

    const quote = extractOzonQuote(
      response,
      deliveryType === "pickup" ? "PVZ" : "COURIER"
    )
    if (!quote) {
      return res.status(422).json({
        message: "Ozon не вернул доступный вариант доставки.",
        raw: response,
      })
    }

    return res.json({
      quote: {
        ...quote,
        warehouse_id: quote.warehouse_id || warehouseId,
        delivery_type: deliveryType === "pickup" ? "pickup" : "courier",
        map_point_id: mapPointId || undefined,
        quoted_amount: quote.amount,
      },
    })
  } catch (error) {
    return res.status(502).json({
      message: error instanceof Error ? error.message : "Ozon Delivery error.",
    })
  }
}

function positiveInteger(value: unknown) {
  const result = Number(value)
  return Number.isSafeInteger(result) && result > 0 ? result : 0
}
