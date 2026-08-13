import crypto from "node:crypto"
import {
  AbstractPaymentProvider,
  BigNumber,
  MedusaError,
  PaymentActions,
  PaymentSessionStatus,
} from "@medusajs/framework/utils"
import type {
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  ProviderWebhookPayload,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  WebhookActionResult,
} from "@medusajs/framework/types"

export type YandexPayPaymentOptions = {
  apiUrl: string
  apiKey: string
  storefrontUrl: string
  availablePaymentMethods?: string[]
  timeoutMs?: number
  taxCode?: number
}

type PaymentStatus =
  | "PENDING"
  | "AUTHORIZED"
  | "CAPTURED"
  | "CONFIRMED"
  | "VOIDED"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED"
  | "FAILED"

type YandexCartItem = {
  productId: string
  title: string
  quantity: { count: string }
  total: string
  receipt?: { tax: number }
}

export default class YandexPayPaymentProviderService extends AbstractPaymentProvider<YandexPayPaymentOptions> {
  static identifier = "yandex-pay"

  constructor(container: Record<string, unknown>, options: YandexPayPaymentOptions) {
    super(container, options)
  }

  static validateOptions(options: Record<string, unknown>) {
    const required = ["apiUrl", "apiKey", "storefrontUrl"]
    const missing = required.filter((key) => !String(options[key] ?? "").trim())
    if (missing.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Yandex Pay options are missing: ${missing.join(", ")}`
      )
    }
  }

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    if (input.currency_code.toUpperCase() !== "RUB") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Yandex Pay is configured for RUB payments only."
      )
    }

    const sessionId = stringValue(input.data?.session_id)
    if (!sessionId) throw new Error("Medusa payment session ID is missing.")

    const cartId = stringValue(input.data?.cart_id)
    const amount = new BigNumber(input.amount).numeric.toFixed(2)
    const returnUrl = new URL("checkout", ensureTrailingSlash(this.config.storefrontUrl))
    returnUrl.searchParams.set("cart_id", cartId)

    const successUrl = new URL(returnUrl)
    successUrl.searchParams.set("yandex_pay_return", "success")
    const errorUrl = new URL(returnUrl)
    errorUrl.searchParams.set("yandex_pay_return", "error")
    const abortUrl = new URL(returnUrl)
    abortUrl.searchParams.set("yandex_pay_return", "abort")

    const requestBody: Record<string, unknown> = {
      orderId: sessionId,
      currencyCode: "RUB",
      isPrepayment: false,
      availablePaymentMethods:
        this.config.availablePaymentMethods?.length
          ? this.config.availablePaymentMethods
          : ["CARD"],
      orderSource: "WEBSITE",
      purpose: `Оплата заказа ${cartId || sessionId}`.slice(0, 1000),
      metadata: JSON.stringify({ cartId }).slice(0, 2048),
      redirectUrls: {
        onSuccess: successUrl.toString(),
        onError: errorUrl.toString(),
        onAbort: abortUrl.toString(),
      },
    }

    const email = stringValue(input.data?.email)
    const phone = stringValue(input.data?.phone)
    if (email) requestBody.fiscalContact = email
    if (phone) requestBody.billingPhone = phone

    const suppliedItems = yandexCartItems(input.data?.items)
    const items = suppliedItems.length && cartTotal(suppliedItems) === amount
      ? suppliedItems
      : [{
          productId: ("order-" + (cartId || sessionId)).slice(0, 2048),
          title: ("Заказ " + (cartId || sessionId)).slice(0, 2048),
          quantity: { count: "1" },
          total: amount,
        }]
    if (Number.isInteger(this.config.taxCode)) {
      for (const item of items) item.receipt = { tax: Number(this.config.taxCode) }
    }
    requestBody.cart = {
      externalId: cartId || sessionId,
      items,
      total: { amount },
    }

    const response = await this.request<{ data?: { paymentUrl?: string } }>(
      "/api/merchant/v1/orders",
      { method: "POST", body: requestBody, requestId: sessionId }
    )
    const paymentUrl = stringValue(response.data?.paymentUrl)
    if (!paymentUrl) throw new Error("Yandex Pay did not return a payment URL.")

    return {
      id: sessionId,
      status: PaymentSessionStatus.PENDING,
      data: {
        ...input.data,
        yandex_pay_payment_url: paymentUrl,
        yandex_pay_order_id: sessionId,
        cart_id: cartId,
      },
    }
  }

  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    return { data: input.data, status: medusaStatus(await this.paymentStatus(dataValue(input.data))) }
  }

  async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    return { data: input.data, status: medusaStatus(await this.paymentStatus(dataValue(input.data))) }
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    return { data: input.data, status: medusaStatus(await this.paymentStatus(dataValue(input.data))) }
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    await this.rollbackIfPossible(dataValue(input.data))
    return { data: input.data }
  }

  async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    const order = await this.getOrder(dataValue(input.data))
    return { data: { ...input.data, yandex_pay_order: order } }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    // The basic Yandex Pay flow is one-stage: CAPTURED means funds are already debited.
    return { data: input.data }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const orderId = orderIdFrom(dataValue(input.data))
    const refundAmount = new BigNumber(input.amount).numeric.toFixed(2)
    const externalOperationId = crypto.randomUUID()
    const response = await this.request<Record<string, unknown>>(
      `/api/merchant/v2/orders/${encodeURIComponent(orderId)}/refund`,
      {
        method: "POST",
        body: { refundAmount, externalOperationId },
        requestId: externalOperationId,
      }
    )
    return { data: { ...input.data, yandex_pay_refund: response } }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    await this.rollbackIfPossible(dataValue(input.data))
    return { data: input.data }
  }

  async getWebhookActionAndData(
    payload: ProviderWebhookPayload["payload"]
  ): Promise<WebhookActionResult> {
    const body = objectValue(payload.data)
    const eventOrder = objectValue(body.order)
    const sessionId = stringValue(eventOrder.orderId)
    if (!sessionId) return { action: PaymentActions.NOT_SUPPORTED }

    const order = await this.getOrder({ yandex_pay_order_id: sessionId })
    const status = stringValue(order.paymentStatus)
    const amount = Number(order.orderAmount)
    if ((status === "CAPTURED" || status === "CONFIRMED") && Number.isFinite(amount)) {
      return {
        action: PaymentActions.AUTHORIZED,
        data: { session_id: sessionId, amount: new BigNumber(amount) },
      }
    }
    if (status === "FAILED" || status === "VOIDED") {
      return { action: PaymentActions.FAILED }
    }
    return { action: PaymentActions.NOT_SUPPORTED }
  }

  private async paymentStatus(data: Record<string, unknown>): Promise<PaymentStatus> {
    const order = await this.getOrder(data)
    const status = stringValue(order.paymentStatus) as PaymentStatus
    if (!status) throw new Error("Yandex Pay order response has no payment status.")
    return status
  }

  private async getOrder(data: Record<string, unknown>) {
    const orderId = orderIdFrom(data)
    const response = await this.request<{ data?: { order?: Record<string, unknown> } }>(
      `/api/merchant/v1/orders/${encodeURIComponent(orderId)}`,
      { method: "GET", requestId: crypto.randomUUID() }
    )
    if (!response.data?.order) throw new Error("Yandex Pay did not return order details.")
    return response.data.order
  }

  private async rollbackIfPossible(data: Record<string, unknown>) {
    const orderId = stringValue(data.yandex_pay_order_id)
    if (!orderId) return
    try {
      await this.request(`/api/merchant/v1/orders/${encodeURIComponent(orderId)}/rollback`, {
        method: "POST",
        body: {},
        requestId: crypto.randomUUID(),
      })
    } catch {
      // Rollback is best-effort: paid or expired orders cannot be rolled back.
    }
  }

  private async request<T = Record<string, unknown>>(
    path: string,
    options: { method: "GET" | "POST"; body?: Record<string, unknown>; requestId: string }
  ): Promise<T> {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs ?? 10000)
    try {
      const response = await fetch(`${this.config.apiUrl.replace(/\/$/, "")}${path}`, {
        method: options.method,
        headers: {
          Authorization: `Api-Key ${this.config.apiKey}`,
          "Content-Type": "application/json",
          "X-Request-Id": options.requestId,
          "X-Request-Timeout": String(this.config.timeoutMs ?? 10000),
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      })
      const text = await response.text()
      const result = text ? JSON.parse(text) : {}
      if (!response.ok || result?.status === "fail") {
        const message =
          result?.message || result?.reason || result?.data?.message || response.statusText
        throw new Error(`Yandex Pay API error (${response.status}): ${message}`)
      }
      return result as T
    } finally {
      clearTimeout(timeout)
    }
  }
}

function medusaStatus(status: PaymentStatus): PaymentSessionStatus {
  if (status === "CAPTURED" || status === "CONFIRMED") {
    return PaymentSessionStatus.CAPTURED
  }
  if (status === "AUTHORIZED") return PaymentSessionStatus.AUTHORIZED
  if (status === "FAILED" || status === "VOIDED") return PaymentSessionStatus.ERROR
  return PaymentSessionStatus.PENDING
}

function orderIdFrom(data: Record<string, unknown>) {
  const orderId = stringValue(data.yandex_pay_order_id || data.session_id)
  if (!orderId) throw new Error("Yandex Pay order ID is missing.")
  return orderId
}

function yandexCartItems(value: unknown): YandexCartItem[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item, index) => {
    const row = objectValue(item)
    const productId = stringValue(row.product_id || row.productId || `item-${index + 1}`)
    const title = stringValue(row.title).trim()
    const total = Number(row.total)
    const quantity = Number(row.quantity)
    if (!productId || !title || !Number.isFinite(total) || total <= 0) return []
    const count = Number.isFinite(quantity) && quantity > 0 ? quantity : 1
    return [{
      productId: productId.slice(0, 2048),
      title: (title + (count > 1 ? " × " + count : "")).slice(0, 2048),
      quantity: { count: "1" },
      total: total.toFixed(2),
    }]
  })
}

function cartTotal(items: YandexCartItem[]) {
  return items.reduce((sum, item) => sum + Number(item.total), 0).toFixed(2)
}

function dataValue(value: Record<string, unknown> | undefined): Record<string, unknown> {
  return value ?? {}
}

function objectValue(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {}
}

function stringValue(value: unknown) {
  return value == null ? "" : String(value)
}

function ensureTrailingSlash(value: string) {
  return value.endsWith("/") ? value : `${value}/`
}
