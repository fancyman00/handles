import type { OzonDeliveryClient } from "./client"
import {
  normalizePickupPoints,
  type OzonPickupPoint,
} from "./helpers"

type RawPoint = {
  id: number
  lat: number
  lng: number
}

type Viewport = {
  south: number
  west: number
  north: number
  east: number
}

type CacheEntry = {
  fetchedAt: number
  points: RawPoint[]
}

const CACHE_TTL_MS = 60 * 60 * 1000
const MAX_ENRICH = 100
const MAX_SCAN_WITH_QUERY = 800

function normalizeCityKey(city: string) {
  return city
    .trim()
    .toLowerCase()
    .replace(/^((г|город)\.?\s+)/u, "")
    .replace(/\s+/g, " ")
}

const CITY_CENTERS: Record<string, { lat: number; lng: number; radius: number }> = {
  москва: { lat: 55.7558, lng: 37.6173, radius: 0.45 },
  "санкт-петербург": { lat: 59.9343, lng: 30.3351, radius: 0.4 },
  "спб": { lat: 59.9343, lng: 30.3351, radius: 0.4 },
  волгоград: { lat: 48.708, lng: 44.513, radius: 0.35 },
  волжский: { lat: 48.785, lng: 44.775, radius: 0.2 },
  краснодар: { lat: 45.0355, lng: 38.9753, radius: 0.35 },
  "екатеринбург": { lat: 56.8389, lng: 60.6057, radius: 0.35 },
  "новосибирск": { lat: 55.0084, lng: 82.9357, radius: 0.35 },
  "нижний новгород": { lat: 56.2965, lng: 43.9361, radius: 0.3 },
  казань: { lat: 55.8304, lng: 49.0661, radius: 0.3 },
  самара: { lat: 53.1959, lng: 50.1002, radius: 0.3 },
  "ростов-на-дону": { lat: 47.2357, lng: 39.7015, radius: 0.3 },
  уфа: { lat: 54.7388, lng: 55.9721, radius: 0.3 },
  "воронеж": { lat: 51.672, lng: 39.1843, radius: 0.25 },
  пермь: { lat: 58.0105, lng: 56.2502, radius: 0.25 },
  "красноярск": { lat: 56.0153, lng: 92.8932, radius: 0.35 },
  "омск": { lat: 54.9885, lng: 73.3242, radius: 0.3 },
  челябинск: { lat: 55.1644, lng: 61.4368, radius: 0.25 },
  тюмень: { lat: 57.153, lng: 65.5343, radius: 0.25 },
  саратов: { lat: 51.5336, lng: 46.0343, radius: 0.25 },
}

let cache: CacheEntry | null = null

export function viewportFromCity(city: string): Viewport | null {
  const key = normalizeCityKey(city)
  if (!key) return null
  const center = CITY_CENTERS[key]
  if (!center) return null
  return {
    south: center.lat - center.radius,
    north: center.lat + center.radius,
    west: center.lng - center.radius,
    east: center.lng + center.radius,
  }
}

function matchesQuery(point: OzonPickupPoint, query: string) {
  const haystack = `${point.name} ${point.address} ${point.city}`.toLowerCase()
  return haystack.includes(query)
}

function matchesCity(point: OzonPickupPoint, cityNeedle: string) {
  if (CITY_CENTERS[cityNeedle]) return true
  const haystack = `${point.address} ${point.city}`.toLowerCase()
  return haystack.includes(cityNeedle)
}

export function viewportCenter(viewport: Viewport) {
  return {
    lat: (viewport.south + viewport.north) / 2,
    lng: (viewport.west + viewport.east) / 2,
  }
}

export async function listOzonPickupPoints(
  client: OzonDeliveryClient,
  input: {
    city?: string
    viewport?: Viewport
    query?: string
    limit?: number
  }
): Promise<OzonPickupPoint[]> {
  const viewport =
    input.viewport ??
    (input.city ? viewportFromCity(input.city) : null) ??
    viewportFromCity("Москва")
  if (!viewport) {
    throw new Error("Укажите город или область карты для поиска ПВЗ Ozon.")
  }

  const index = await getPickupIndex(client)
  const center = viewportCenter(viewport)
  const inArea = index
    .filter((point) => inViewport(point, viewport))
    .sort(
      (a, b) =>
        distanceSq(a, center.lat, center.lng) -
        distanceSq(b, center.lat, center.lng)
    )

  const query = input.query?.trim().toLowerCase()
  const cityNeedle = input.city ? normalizeCityKey(input.city) : ""
  const limit = Math.min(Math.max(input.limit ?? 80, 1), MAX_ENRICH)

  if (query) {
    const results: OzonPickupPoint[] = []
    const scanLimit = Math.min(inArea.length, MAX_SCAN_WITH_QUERY)
    for (let offset = 0; offset < scanLimit; offset += 100) {
      const chunk = inArea.slice(offset, offset + 100)
      const enriched = await enrichPickupPoints(
        client,
        chunk.map((point) => point.id)
      )
      for (const point of enriched) {
        if (!matchesQuery(point, query)) continue
        if (cityNeedle && !matchesCity(point, cityNeedle)) continue
        results.push(point)
        if (results.length >= limit) break
      }
      if (results.length >= limit) break
    }
    return results
  }

  const candidates = inArea.slice(0, MAX_ENRICH)
  if (!candidates.length) return []

  const enriched = await enrichPickupPoints(
    client,
    candidates.map((point) => point.id)
  )

  const filtered = enriched.filter((point) => {
    if (cityNeedle && !matchesCity(point, cityNeedle)) return false
    return true
  })

  return filtered.slice(0, limit)
}

async function getPickupIndex(client: OzonDeliveryClient) {
  const now = Date.now()
  if (cache && now - cache.fetchedAt < CACHE_TTL_MS) {
    return cache.points
  }

  const response = await client.listPickupPoints({})
  const rows = normalizePickupPoints(response)
  const points: RawPoint[] = []
  for (const row of rows) {
    const id = Number(row.id)
    if (!Number.isSafeInteger(id) || id <= 0) continue
    if (row.latitude == null || row.longitude == null) continue
    points.push({ id, lat: row.latitude, lng: row.longitude })
  }

  cache = { fetchedAt: now, points }
  return points
}

async function enrichPickupPoints(client: OzonDeliveryClient, ids: number[]) {
  const out: OzonPickupPoint[] = []
  for (let offset = 0; offset < ids.length; offset += 100) {
    const chunk = ids.slice(offset, offset + 100)
    const response = await client.pickupPointInfo({ map_point_ids: chunk })
    out.push(...normalizePickupPoints(response))
  }
  return out
}

function inViewport(point: RawPoint, viewport: Viewport) {
  return (
    point.lat >= viewport.south &&
    point.lat <= viewport.north &&
    point.lng >= viewport.west &&
    point.lng <= viewport.east
  )
}

function distanceSq(point: RawPoint, lat: number, lng: number) {
  const dLat = point.lat - lat
  const dLng = point.lng - lng
  return dLat * dLat + dLng * dLng
}
