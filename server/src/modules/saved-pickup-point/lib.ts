import type { MedusaContainer } from "@medusajs/framework/types"
import { SAVED_PICKUP_POINT_MODULE } from "."

export const PICKUP_CARRIERS = ["ozon", "yandex", "wb"] as const
export type PickupCarrier = (typeof PICKUP_CARRIERS)[number]

export type SavedPickupInput = {
  carrier: PickupCarrier
  external_id?: string | null
  name: string
  address: string
  city: string
  postal_code?: string | null
  latitude?: number | null
  longitude?: number | null
}

export function isPickupCarrier(value: unknown): value is PickupCarrier {
  return PICKUP_CARRIERS.includes(value as PickupCarrier)
}

/**
 * Save (or refresh) a Customer's pickup point. Dedup is by carrier +
 * external_id; for Wildberries (no id) it's carrier + city + address. A repeat
 * save updates the details and bumps `last_used_at`, which is what makes the
 * most-recent point the next-checkout default for that Carrier.
 */
export async function upsertSavedPickupPoint(
  container: MedusaContainer,
  customerId: string,
  input: SavedPickupInput
) {
  const service: any = container.resolve(SAVED_PICKUP_POINT_MODULE)

  const filters: Record<string, unknown> = {
    customer_id: customerId,
    carrier: input.carrier,
  }
  if (input.external_id) {
    filters.external_id = input.external_id
  } else {
    filters.city = input.city
    filters.address = input.address
  }

  const [existing] = await service.listSavedPickupPoints(filters, { take: 1 })

  const data = {
    carrier: input.carrier,
    external_id: input.external_id ?? null,
    name: input.name,
    address: input.address,
    city: input.city,
    postal_code: input.postal_code ?? null,
    latitude: input.latitude ?? null,
    longitude: input.longitude ?? null,
    last_used_at: new Date(),
  }

  if (existing) {
    return service.updateSavedPickupPoints({ id: existing.id, ...data })
  }
  return service.createSavedPickupPoints({
    customer_id: customerId,
    ...data,
  })
}
