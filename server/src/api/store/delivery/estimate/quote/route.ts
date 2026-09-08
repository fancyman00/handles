import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  mapYandexEstimateError,
  quoteYandexDeliveryEstimate,
  type DeliveryEstimateItem,
} from "../../../../../modules/delivery-quote/yandex-estimate"
import {
  RECIPIENT_PAYMENT_METHOD,
  yandexDeliveryEnabledFromEnv,
} from "../../../../../modules/yandex-fulfillment/client"

type QuoteBody = {
  delivery_type?: "pickup" | "courier"
  carrier?: string
  pickup_point_id?: string
  city?: string
  address?: string
  postal_code?: string
  items?: DeliveryEstimateItem[]
}

/** Delivery price estimate for manual carriers (Ozon, WB) via Yandex pricing API. */
export async function POST(req: MedusaRequest<QuoteBody>, res: MedusaResponse) {
  if (!yandexDeliveryEnabledFromEnv()) {
    return res.status(404).json({ message: "Delivery estimate is disabled." })
  }

  const items = Array.isArray(req.body?.items) ? req.body.items : []
  if (!items.length) {
    return res.status(400).json({ message: "Cart items are required." })
  }

  const carrier = String(req.body?.carrier ?? "").trim()

  try {
    const quote = await quoteYandexDeliveryEstimate({
      delivery_type: req.body?.delivery_type === "courier" ? "courier" : "pickup",
      // Yandex takes the delivery fee from the recipient; the manual carriers
      // are settled with the shop, so their tariff stays quoted as prepaid.
      payment_method: carrier === "yandex" ? RECIPIENT_PAYMENT_METHOD : undefined,
      pickup_point_id: String(req.body?.pickup_point_id ?? "").trim() || undefined,
      city: String(req.body?.city ?? "").trim() || undefined,
      address: String(req.body?.address ?? "").trim() || undefined,
      postal_code: String(req.body?.postal_code ?? "").trim() || undefined,
      items,
    })

    return res.json({
      quote: {
        ...quote,
        quoted_amount: quote.amount,
        carrier: carrier || undefined,
        delivery_type: req.body?.delivery_type === "courier" ? "courier" : "pickup",
        manual_fulfillment: carrier !== "yandex",
      },
    })
  } catch (error) {
    return res.status(502).json({
      message: mapYandexEstimateError(error),
    })
  }
}
