import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  OzonDeliveryClient,
  ozonDeliveryEnabledFromEnv,
  ozonOptionsFromEnv,
} from "../../../../../modules/ozon-fulfillment/client"
import { normalizePickupPoints } from "../../../../../modules/ozon-fulfillment/helpers"

type PickupPointBody = {
  city?: string
  latitude?: number
  longitude?: number
}

export async function POST(
  req: MedusaRequest<PickupPointBody>,
  res: MedusaResponse
) {
  if (!ozonDeliveryEnabledFromEnv()) {
    return res.status(404).json({ message: "Ozon Delivery is disabled." })
  }

  const city = String(req.body?.city ?? "").trim()
  if (!city) return res.status(400).json({ message: "City is required." })

  try {
    const client = new OzonDeliveryClient(ozonOptionsFromEnv())
    const body: Record<string, unknown> = {
      city,
      city_name: city,
      filter: { city },
    }
    if (
      Number.isFinite(req.body?.latitude) &&
      Number.isFinite(req.body?.longitude)
    ) {
      body.latitude = req.body?.latitude
      body.longitude = req.body?.longitude
    }

    let points = normalizePickupPoints(await client.listPickupPoints(body))
    if (!points.length) {
      points = normalizePickupPoints(await client.deliveryMap(body))
    }
    return res.json({ pickup_points: points })
  } catch (error) {
    return res.status(502).json({
      message: error instanceof Error ? error.message : "Ozon Delivery error.",
    })
  }
}
