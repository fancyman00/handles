export type YandexDeliveryOptions = {
  apiUrl: string
  token: string
  /** Sorting-center station_id for self drop-off (preferred source for API). */
  dropOffStationId?: string
  /** Legacy fallback when dropOffStationId is unset (seller warehouse or SC). */
  stationId: string
  merchantId?: string
  timeoutMs?: number
  defaultWeightGrams?: number
  defaultLengthCm?: number
  defaultWidthCm?: number
  defaultHeightCm?: number
}

type YandexErrorBody = {
  code?: string
  message?: string
  description?: string
}

/**
 * Payment on receipt: the goods are already paid on the site, and the pickup
 * point collects only `delivery_cost`.
 */
export const RECIPIENT_PAYMENT_METHOD = "card_on_receipt"

/** Nothing is collected on delivery — the shop settles the tariff with Yandex. */
export const PREPAID_PAYMENT_METHOD = "already_paid"

/**
 * Yandex accepts payment on receipt for `self_pickup` only — a courier request
 * is rejected outright ("Payment method 'card' is not allowed for courier
 * delivery"), both when pricing and when creating it. So the recipient pays at
 * a pickup point, and courier goes out prepaid.
 */
export function yandexPaymentMethod(selfPickup: boolean) {
  return selfPickup ? RECIPIENT_PAYMENT_METHOD : PREPAID_PAYMENT_METHOD
}

export class YandexDeliveryClient {
  private readonly baseUrl: string
  private readonly timeoutMs: number

  constructor(private readonly options: YandexDeliveryOptions) {
    this.baseUrl = options.apiUrl.replace(/\/$/, "")
    this.timeoutMs = options.timeoutMs ?? 10_000
  }

  async detectLocation(location: string) {
    return this.request<{ variants?: { geo_id: number; address: string }[] }>(
      "/api/b2b/platform/location/detect",
      { method: "POST", body: JSON.stringify({ location }) }
    )
  }

  async listPickupPoints(geoId: number) {
    return this.request<unknown[]>("/api/b2b/platform/pickup-points/list", {
      method: "POST",
      body: JSON.stringify({
        geo_id: geoId,
        payment_method: RECIPIENT_PAYMENT_METHOD,
        type: "pickup_point",
      }),
    })
  }

  async calculatePrice(body: Record<string, unknown>) {
    return this.request<{ pricing_total: string; delivery_days?: number }>(
      "/api/b2b/platform/pricing-calculator",
      { method: "POST", body: JSON.stringify(body) }
    )
  }

  async createOrder(body: Record<string, unknown>) {
    return this.request<{ request_id: string }>(
      "/api/b2b/platform/request/create?send_unix=false",
      { method: "POST", body: JSON.stringify(body) }
    )
  }

  async cancelOrder(requestId: string) {
    return this.request<Record<string, unknown>>(
      "/api/b2b/platform/request/cancel",
      { method: "POST", body: JSON.stringify({ request_id: requestId }) }
    )
  }

  async requestInfo(requestId: string) {
    return this.request<Record<string, unknown>>(
      `/api/b2b/platform/request/info?request_id=${encodeURIComponent(requestId)}`,
      { method: "GET" }
    )
  }

  private async request<T>(path: string, init: RequestInit): Promise<T> {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs)

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${this.options.token}`,
          "Content-Type": "application/json",
          "Accept-Language": "ru",
          ...init.headers,
        },
      })

      const contentType = response.headers.get("content-type") ?? ""
      const payload = contentType.includes("application/json")
        ? ((await response.json()) as T & YandexErrorBody)
        : undefined

      if (!response.ok) {
        const details = payload as YandexErrorBody | undefined
        throw new Error(
          `Yandex Delivery ${response.status}: ${
            details?.message ?? details?.description ?? details?.code ?? response.statusText
          }`
        )
      }

      return payload as T
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error(`Yandex Delivery request timed out after ${this.timeoutMs} ms.`)
      }
      throw error
    } finally {
      clearTimeout(timeout)
    }
  }
}

export function yandexOptionsFromEnv(): YandexDeliveryOptions {
  return {
    apiUrl:
      process.env.YANDEX_DELIVERY_API_URL ||
      "https://b2b-authproxy.taxi.yandex.net",
    token: process.env.YANDEX_DELIVERY_TOKEN || "",
    dropOffStationId:
      process.env.YANDEX_DELIVERY_DROP_OFF_STATION_ID?.trim() || undefined,
    stationId: process.env.YANDEX_DELIVERY_STATION_ID || "",
    merchantId: process.env.YANDEX_DELIVERY_MERCHANT_ID || undefined,
    timeoutMs: numberFromEnv("YANDEX_DELIVERY_TIMEOUT_MS", 10_000),
    defaultWeightGrams: numberFromEnv("DELIVERY_DEFAULT_WEIGHT_GRAMS", 1_000),
    defaultLengthCm: numberFromEnv("DELIVERY_DEFAULT_LENGTH_CM", 30),
    defaultWidthCm: numberFromEnv("DELIVERY_DEFAULT_WIDTH_CM", 20),
    defaultHeightCm: numberFromEnv("DELIVERY_DEFAULT_HEIGHT_CM", 10),
  }
}

export function yandexDeliveryEnabledFromEnv() {
  const flag = process.env.YANDEX_DELIVERY_ENABLED
  if (flag === "true") return true
  if (flag === "false") return false
  return Boolean(process.env.YANDEX_DELIVERY_TOKEN?.trim())
}

function numberFromEnv(name: string, fallback: number) {
  const value = Number(process.env[name])
  return Number.isFinite(value) && value > 0 ? value : fallback
}
