import type { OzonDeliveryClient, OzonDeliveryOptions } from "./client"

export type OzonQuoteSelection = {
  warehouse_id: number
  delivery_method_id: number
  timeslot_id?: number
  logistic_date_from?: string
  logistic_date_to?: string
  amount: number
  delivery_type: string
  label?: string
}

export type OzonPickupPoint = {
  id: string
  name: string
  address: string
  city: string
  postalCode: string
  latitude: number | null
  longitude: number | null
}

export async function resolveOzonWarehouseId(
  client: OzonDeliveryClient,
  options: OzonDeliveryOptions,
  data?: Record<string, unknown>
) {
  const fromData = positiveInteger(data?.warehouse_id)
  if (fromData) return fromData
  if (options.warehouseId) return options.warehouseId

  const response = await client.listWarehouses({})
  const rows = collectArrays(response, ["result", "warehouses", "items"])
  for (const row of rows) {
    const id = positiveInteger(
      row.warehouse_id ?? row.id ?? recordValue(row.warehouse)?.warehouse_id
    )
    if (id) return id
  }
  throw new Error(
    "Задайте OZON_WAREHOUSE_ID — ID склада продавца в кабинете Ozon."
  )
}

export async function resolveOzonSkuMap(
  client: OzonDeliveryClient,
  items: Record<string, unknown>[]
) {
  const map = new Map<string, number>()
  const missing: string[] = []

  for (const item of items) {
    const offer = stringValue(item.sku)
    if (!offer) continue
    const key = offer.toUpperCase()
    const fromMeta =
      positiveInteger(item.ozon_sku) ||
      positiveInteger(recordValue(item.metadata)?.ozon_sku)
    if (fromMeta) {
      map.set(key, fromMeta)
      continue
    }
    if (!map.has(key)) missing.push(offer)
  }

  const uniqueMissing = [...new Set(missing)]
  if (uniqueMissing.length) {
    const response = await client.productInfoList({
      offer_id: uniqueMissing,
    })
    const rows = collectArrays(response, ["items", "result", "products"])
    for (const row of rows) {
      const offer = stringValue(row.offer_id ?? row.offerId).toUpperCase()
      const sku = positiveInteger(row.sku ?? row.ozon_sku ?? row.product_id)
      if (offer && sku) map.set(offer, sku)
    }
  }

  return map
}

export function extractOzonQuote(
  response: Record<string, unknown>,
  preferredType: "PVZ" | "COURIER"
): OzonQuoteSelection | null {
  const methods = collectArrays(response, [
    "delivery_methods",
    "methods",
    "splits",
    "result",
    "options",
  ])

  const ranked = methods
    .map((row) => normalizeMethod(row))
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
    .sort((a, b) => {
      const aMatch = a.delivery_type.includes(preferredType) ? 0 : 1
      const bMatch = b.delivery_type.includes(preferredType) ? 0 : 1
      if (aMatch !== bMatch) return aMatch - bMatch
      return a.amount - b.amount
    })

  return ranked[0] ?? null
}

export function normalizePickupPoints(payload: unknown): OzonPickupPoint[] {
  const root = recordValue(payload) ?? {}
  const rows = collectArrays(root, [
    "points",
    "pickup_points",
    "map_points",
    "result",
    "items",
    "data",
  ])
  return rows
    .map((row) => {
      const location = recordValue(row.location) ?? recordValue(row.address) ?? {}
      const position =
        recordValue(row.position) ??
        recordValue(row.coordinates) ??
        recordValue(row.coords) ??
        {}
      const deliveryMethod = recordValue(row.delivery_method)
      const deliveryType = recordValue(deliveryMethod?.delivery_type)
      const methodLocation =
        recordValue(deliveryMethod?.address_details) ?? location
      const methodCoords =
        recordValue(deliveryMethod?.coordinates) ?? position
      const coordinate = recordValue(row.coordinate)
      const id = stringValue(
        row.map_point_id ??
          deliveryMethod?.map_point_id ??
          row.id ??
          row.point_id ??
          row.code
      )
      if (!id) return null
      return {
        id,
        name:
          stringValue(
            deliveryType?.name ??
              row.name ??
              row.title ??
              row.provider_name
          ) || "Пункт выдачи Ozon",
        address: stringValue(
          deliveryMethod?.address ??
            row.full_address ??
            row.address_tail ??
            row.address ??
            location.full_address ??
            location.address
        ),
        city: stringValue(
          methodLocation.city ??
            row.city ??
            location.city ??
            location.locality ??
            row.settlement
        ),
        postalCode: stringValue(
          methodLocation.postal_code ??
            row.postal_code ??
            row.zip_code ??
            location.postal_code
        ),
        latitude: numberOrNull(
          methodCoords.lat ??
            methodCoords.latitude ??
            row.latitude ??
            position.latitude ??
            position.lat ??
            coordinate?.lat
        ),
        longitude: numberOrNull(
          methodCoords.long ??
            methodCoords.lng ??
            methodCoords.longitude ??
            row.longitude ??
            position.longitude ??
            position.lon ??
            position.lng ??
            coordinate?.long
        ),
      } satisfies OzonPickupPoint
    })
    .filter((point): point is OzonPickupPoint => Boolean(point))
}

function normalizeMethod(row: Record<string, unknown>) {
  const method =
    recordValue(row.delivery_method) ??
    recordValue(row.method) ??
    row
  const timeslot =
    recordValue(method.timeslot) ??
    recordValue(row.timeslot) ??
    firstRecord(method.timeslots) ??
    firstRecord(row.timeslots) ??
    firstRecord(method.logistic_date_range ? [method.logistic_date_range] : [])

  const deliveryMethodId = positiveInteger(
    method.delivery_method_id ?? method.id ?? row.delivery_method_id
  )
  const warehouseId = positiveInteger(
    row.warehouse_id ?? method.warehouse_id
  )
  if (!deliveryMethodId) return null

  const amount = extractAmount(row) ?? extractAmount(method) ?? 0
  const deliveryType = stringValue(
    method.delivery_type ?? row.delivery_type ?? method.type ?? ""
  ).toUpperCase()

  const dateRange =
    recordValue(method.logistic_date_range) ??
    recordValue(row.logistic_date_range) ??
    recordValue(timeslot)

  return {
    warehouse_id: warehouseId || 0,
    delivery_method_id: deliveryMethodId,
    timeslot_id: positiveInteger(
      timeslot?.timeslot_id ?? timeslot?.id ?? method.timeslot_id
    ) || undefined,
    logistic_date_from: stringValue(
      dateRange?.from ?? dateRange?.date_from ?? timeslot?.from
    ) || undefined,
    logistic_date_to: stringValue(
      dateRange?.to ?? dateRange?.date_to ?? timeslot?.to
    ) || undefined,
    amount,
    delivery_type: deliveryType || "PVZ",
    label: stringValue(method.name ?? row.name ?? method.title),
  }
}

function extractAmount(row: Record<string, unknown> | undefined) {
  if (!row) return null
  const candidates = [
    row.quoted_amount,
    row.price,
    row.amount,
    row.delivery_price,
    row.total_price,
    recordValue(row.price_obj)?.units,
    recordValue(row.delivery_price)?.units,
    recordValue(row.price)?.units,
  ]
  for (const value of candidates) {
    const amount = Number(value)
    if (Number.isFinite(amount) && amount >= 0) {
      // Ozon money.units is major RUB; some payloads use kopecks in "price".
      if (
        Number.isInteger(amount) &&
        amount >= 1000 &&
        (row.price_currency === "RUB_KOPECKS" ||
          stringValue(row.currency).toLowerCase() === "kop")
      ) {
        return amount / 100
      }
      return amount
    }
  }
  return null
}

function collectArrays(
  payload: Record<string, unknown>,
  keys: string[]
): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = []
  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      for (const item of value) {
        const row = recordValue(item)
        if (row) out.push(row)
      }
      return
    }
    const record = recordValue(value)
    if (!record) return
    for (const key of keys) {
      if (key in record) visit(record[key])
    }
  }
  visit(payload)
  // De-dupe by JSON identity of ids when possible.
  const seen = new Set<string>()
  return out.filter((row) => {
    const key = stringValue(
      row.map_point_id ??
        row.delivery_method_id ??
        row.id ??
        row.sku ??
        row.offer_id ??
        JSON.stringify(row)
    )
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function firstRecord(value: unknown): Record<string, unknown> | undefined {
  if (Array.isArray(value)) return recordValue(value[0])
  return recordValue(value)
}

function positiveInteger(value: unknown) {
  const result = Number(value)
  return Number.isSafeInteger(result) && result > 0 ? result : 0
}

function numberOrNull(value: unknown) {
  const result = Number(value)
  return Number.isFinite(result) ? result : null
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value)
}

function recordValue(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}
