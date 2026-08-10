import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  YandexDeliveryClient,
  yandexOptionsFromEnv,
} from "../../../../../modules/yandex-fulfillment/client"

type PickupPointBody = { city?: string }

export async function POST(
  req: MedusaRequest<PickupPointBody>,
  res: MedusaResponse
) {
  if (process.env.YANDEX_DELIVERY_ENABLED !== "true") {
    return res.status(404).json({ message: "Yandex Delivery is disabled." })
  }

  const city = String(req.body?.city ?? "").trim()
  if (!city) return res.status(400).json({ message: "City is required." })

  try {
    const client = new YandexDeliveryClient(yandexOptionsFromEnv())
    const locations = await client.detectLocation(city)
    const geoId = locations.variants?.[0]?.geo_id
    if (!geoId) return res.json({ pickup_points: [] })

    const response = await client.listPickupPoints(geoId)
    const rows = Array.isArray(response)
      ? response
      : Array.isArray((response as { points?: unknown[] })?.points)
        ? (response as { points: unknown[] }).points
        : []
    const pickupPoints = rows.map(normalizePickupPoint).filter((point) => point.id)
    return res.json({ pickup_points: pickupPoints })
  } catch (error) {
    return res.status(502).json({
      message: error instanceof Error ? error.message : "Yandex Delivery error.",
    })
  }
}

function normalizePickupPoint(value: unknown) {
  const point = recordValue(value)
  const location = recordValue(point.location) ?? recordValue(point.address)
  const position = recordValue(point.position) ?? recordValue(point.coordinates)
  return {
    id: stringValue(point.id ?? point.platform_station_id ?? point.platform_id),
    name: stringValue(point.name ?? point.title) || "Пункт выдачи Яндекс",
    address: stringValue(
      point.full_address ?? point.address ?? location?.full_address ?? location?.address
    ),
    latitude: numberValue(point.latitude ?? position?.latitude),
    longitude: numberValue(point.longitude ?? position?.longitude),
  }
}

function recordValue(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value)
}

function numberValue(value: unknown) {
  const result = Number(value)
  return Number.isFinite(result) ? result : null
}
