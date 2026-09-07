export type OzonDeliveryOptions = {
  apiUrl: string
  clientId: string
  apiKey: string
  warehouseId?: number
  /** drop_off = seller brings parcels to Ozon acceptance point; pickup = courier from warehouse */
  firstMile?: "drop_off" | "pickup"
  timeoutMs?: number
  defaultWeightGrams?: number
  defaultLengthCm?: number
  defaultWidthCm?: number
  defaultHeightCm?: number
}

type OzonError = {
  code?: string | number
  message?: string
  details?: string
}

export class OzonDeliveryClient {
  private readonly baseUrl: string
  private readonly timeoutMs: number

  constructor(private readonly options: OzonDeliveryOptions) {
    this.baseUrl = options.apiUrl.replace(/\/$/, "")
    this.timeoutMs = options.timeoutMs ?? 10_000
  }

  deliveryCheck(body: Record<string, unknown>) {
    return this.request<Record<string, unknown>>("/v1/delivery/check", body)
  }

  deliveryCheckout(body: Record<string, unknown>) {
    return this.request<Record<string, unknown>>("/v2/delivery/checkout", body)
  }

  deliveryMap(body: Record<string, unknown> = {}) {
    return this.request<Record<string, unknown>>("/v1/delivery/map", body)
  }

  listPickupPoints(body: Record<string, unknown> = {}) {
    return this.request<Record<string, unknown>>("/v1/delivery/point/list", body)
  }

  pickupPointInfo(body: Record<string, unknown>) {
    return this.request<Record<string, unknown>>("/v1/delivery/point/info", body)
  }

  listWarehouses(body: Record<string, unknown> = {}) {
    return this.request<Record<string, unknown>>("/v2/warehouse/list", body)
  }

  productInfoList(body: Record<string, unknown>) {
    return this.request<Record<string, unknown>>("/v3/product/info/list", body)
  }

  createOrder(body: Record<string, unknown>) {
    return this.request<Record<string, unknown>>("/v2/order/create", body)
  }

  cancelOrder(orderNumber: string) {
    return this.request<Record<string, unknown>>("/v1/order/cancel", {
      order_number: orderNumber,
    })
  }

  cancelPosting(postingNumber: string) {
    return this.request<Record<string, unknown>>("/v1/posting/cancel", {
      posting_number: postingNumber,
    })
  }

  private async request<T>(path: string, body: Record<string, unknown>): Promise<T> {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs)
    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Client-Id": this.options.clientId,
          "Api-Key": this.options.apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      })
      const payload = (await response.json().catch(() => ({}))) as T & OzonError
      if (!response.ok) {
        throw new Error(
          `Ozon Delivery ${response.status}: ${payload.message ?? payload.details ?? payload.code ?? response.statusText}`
        )
      }
      return payload
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error(`Ozon Delivery request timed out after ${this.timeoutMs} ms.`)
      }
      throw error
    } finally {
      clearTimeout(timeout)
    }
  }
}

export function ozonOptionsFromEnv(): OzonDeliveryOptions {
  const warehouseId = Number(process.env.OZON_WAREHOUSE_ID)
  return {
    apiUrl: process.env.OZON_DELIVERY_API_URL || "https://api-seller.ozon.ru",
    clientId: process.env.OZON_CLIENT_ID || "",
    apiKey: process.env.OZON_API_KEY || "",
    warehouseId:
      Number.isSafeInteger(warehouseId) && warehouseId > 0 ? warehouseId : undefined,
    firstMile:
      process.env.OZON_FIRST_MILE?.trim().toLowerCase() === "pickup"
        ? "pickup"
        : "drop_off",
    timeoutMs: numberFromEnv("OZON_DELIVERY_TIMEOUT_MS", 10_000),
    defaultWeightGrams: numberFromEnv("DELIVERY_DEFAULT_WEIGHT_GRAMS", 1_000),
    defaultLengthCm: numberFromEnv("DELIVERY_DEFAULT_LENGTH_CM", 30),
    defaultWidthCm: numberFromEnv("DELIVERY_DEFAULT_WIDTH_CM", 20),
    defaultHeightCm: numberFromEnv("DELIVERY_DEFAULT_HEIGHT_CM", 10),
  }
}

export function ozonDeliveryEnabledFromEnv() {
  const flag = process.env.OZON_DELIVERY_ENABLED
  if (flag === "true") return true
  if (flag === "false") return false
  return Boolean(
    process.env.OZON_CLIENT_ID?.trim() && process.env.OZON_API_KEY?.trim()
  )
}

function numberFromEnv(name: string, fallback: number) {
  const value = Number(process.env[name])
  return Number.isFinite(value) && value > 0 ? value : fallback
}
