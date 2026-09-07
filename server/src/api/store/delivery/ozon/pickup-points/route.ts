import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  OzonDeliveryClient,
  ozonDeliveryEnabledFromEnv,
  ozonOptionsFromEnv,
} from "../../../../../modules/ozon-fulfillment/client"
import { listOzonPickupPoints } from "../../../../../modules/ozon-fulfillment/pickup-index"

type PickupPointBody = {
  city?: string
  query?: string
  limit?: number
  viewport?: {
    south?: number
    west?: number
    north?: number
    east?: number
  }
}

export async function POST(
  req: MedusaRequest<PickupPointBody>,
  res: MedusaResponse
) {
  if (!ozonDeliveryEnabledFromEnv()) {
    return res.status(404).json({ message: "Ozon Delivery is disabled." })
  }

  const city = String(req.body?.city ?? "").trim()
  const query = String(req.body?.query ?? "").trim()
  const viewportInput = req.body?.viewport
  const viewport =
    viewportInput &&
    [viewportInput.south, viewportInput.west, viewportInput.north, viewportInput.east].every(
      (value) => Number.isFinite(Number(value))
    )
      ? {
          south: Number(viewportInput.south),
          west: Number(viewportInput.west),
          north: Number(viewportInput.north),
          east: Number(viewportInput.east),
        }
      : undefined

  if (!city && !viewport) {
    return res.status(400).json({ message: "City or viewport is required." })
  }

  try {
    const client = new OzonDeliveryClient(ozonOptionsFromEnv())
    const pickup_points = await listOzonPickupPoints(client, {
      city: city || undefined,
      viewport,
      query: query || undefined,
      limit: Number(req.body?.limit) || undefined,
    })
    return res.json({ pickup_points })
  } catch (error) {
    return res.status(502).json({
      message: error instanceof Error ? error.message : "Ozon Delivery error.",
    })
  }
}
