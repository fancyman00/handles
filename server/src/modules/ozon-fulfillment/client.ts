export type OzonDeliveryOptions = {
  apiUrl: string
  clientId: string
  apiKey: string
  timeoutMs?: number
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

  listPickupPoints(body: Record<string, unknown> = {}) {
    return this.request<Record<string, unknown>>("/v1/delivery/point/list", body)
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
