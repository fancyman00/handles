import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  mapOzonQuoteError,
  quoteOzonDeliveryEstimate,
  type OzonQuoteItem,
} from "../../../../../modules/delivery-quote/ozon-estimate"
import {
  OzonDeliveryClient,
  ozonDeliveryEnabledFromEnv,
  ozonOptionsFromEnv,
} from "../../../../../modules/ozon-fulfillment/client"

type QuoteBody = {
  delivery_type?: "pickup" | "courier"
  map_point_id?: number | string
  city?: string
  address?: string
  postal_code?: string
  items?: OzonQuoteItem[]
}

/** Ozon delivery quote for checkout — native Ozon tariff, manual fulfillment. */
export async function POST(req: MedusaRequest<QuoteBody>, res: MedusaResponse) {
  if (!ozonDeliveryEnabledFromEnv()) {
    return res.status(404).json({ message: "Ozon Delivery is disabled." })
  }

  const items = Array.isArray(req.body?.items) ? req.body.items : []
  if (!items.length) {
    return res.status(400).json({ message: "Cart items are required." })
  }

  try {
    const client = new OzonDeliveryClient(ozonOptionsFromEnv())
    const quote = await quoteOzonDeliveryEstimate(client, ozonOptionsFromEnv(), {
      delivery_type: req.body?.delivery_type === "courier" ? "courier" : "pickup",
      map_point_id: req.body?.map_point_id,
      city: String(req.body?.city ?? "").trim() || undefined,
      address: String(req.body?.address ?? "").trim() || undefined,
      postal_code: String(req.body?.postal_code ?? "").trim() || undefined,
      items,
    })

    return res.json({ quote })
  } catch (error) {
    return res.status(502).json({
      message: mapOzonQuoteError(error),
    })
  }
}
