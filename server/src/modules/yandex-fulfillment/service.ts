import { AbstractFulfillmentProviderService, MedusaError } from "@medusajs/framework/utils"
import type {
  CalculatedShippingOptionPrice,
  CreateFulfillmentResult,
  FulfillmentDTO,
  FulfillmentItemDTO,
  FulfillmentOption,
  FulfillmentOrderDTO,
  ValidateFulfillmentDataContext,
} from "@medusajs/framework/types"
import {
  YandexDeliveryClient,
  yandexPaymentMethod,
  type YandexDeliveryOptions,
} from "./client"
import { quoteYandexDeliveryEstimate } from "../delivery-quote/yandex-estimate"

type DeliveryData = Record<string, unknown> & {
  pickup_point_id?: string
  pickup_point_name?: string
  delivery_type?: "pickup" | "courier"
  request_id?: string
  /** The tariff shown at checkout, in rubles — what Yandex collects on receipt. */
  quoted_amount?: number | string
}

export default class YandexFulfillmentService extends AbstractFulfillmentProviderService {
  static identifier = "yandex"
  private readonly client: YandexDeliveryClient

  constructor(_container: Record<string, unknown>, private readonly options: YandexDeliveryOptions) {
    super()
    this.client = new YandexDeliveryClient(options)
  }

  static validateOptions(options: Record<string, unknown>) {
    const missing = ["apiUrl", "token"].filter(
      (key) => !String(options[key] ?? "").trim()
    )
    if (missing.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Yandex Delivery options are missing: ${missing.join(", ")}`
      )
    }
  }

  async getFulfillmentOptions(): Promise<FulfillmentOption[]> {
    return [
      { id: "yandex-pickup", delivery_type: "pickup" },
      { id: "yandex-courier", delivery_type: "courier" },
    ]
  }

  async validateFulfillmentData(
    optionData: Record<string, unknown>,
    data: DeliveryData,
    _context: ValidateFulfillmentDataContext
  ) {
    const service = String(optionData.id ?? "")
    if (service === "yandex-pickup" && !stringValue(data.pickup_point_id)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Выберите пункт выдачи Яндекс Доставки."
      )
    }
    return {
      ...data,
      carrier: "yandex",
      service,
      delivery_type: service === "yandex-pickup" ? "pickup" : "courier",
    }
  }

  async validateOption(data: Record<string, unknown>): Promise<boolean> {
    return data.id === "yandex-pickup" || data.id === "yandex-courier"
  }

  async canCalculate(): Promise<boolean> {
    return true
  }

  /**
   * Zero, always. At a pickup point Yandex collects the fee from the recipient,
   * so the cart must not charge it twice; for courier the tariff is settled
   * with the shop off-site, so it stays out of the order total as well. Either
   * way it is quoted for display (and stored as `quoted_amount`) through
   * `/store/delivery/estimate/quote`, and only the pickup case passes it on as
   * `billing_info.delivery_cost`.
   */
  async calculatePrice(): Promise<CalculatedShippingOptionPrice> {
    return { calculated_amount: 0, is_calculated_price_tax_inclusive: true }
  }

  async createFulfillment(
    data: DeliveryData,
    items: Partial<Omit<FulfillmentItemDTO, "fulfillment">>[],
    order: Partial<FulfillmentOrderDTO> | undefined,
    fulfillment: Partial<Omit<FulfillmentDTO, "provider_id" | "data" | "items">>
  ): Promise<CreateFulfillmentResult> {
    const sourceStationId = this.sourceStationId()
    if (!sourceStationId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Задайте YANDEX_DELIVERY_DROP_OFF_STATION_ID (СЦ для самопривоза) или YANDEX_DELIVERY_STATION_ID."
      )
    }
    const parcel = parcelFromItems(items, this.options)
    const address = recordValue(fulfillment.delivery_address) ?? recordValue(order?.shipping_address)
    const pickupPointId = stringValue(data.pickup_point_id)
    // Courier is prepaid, so there is nothing for Yandex to collect and no
    // reason to spend a pricing call working out how much that would be.
    const deliveryCostKopecks = pickupPointId
      ? await this.deliveryCostKopecks(data, items, order)
      : 0
    const requestKey = stringValue(fulfillment.id) || stringValue(order?.id) || crypto.randomUUID()
    const destination = pickupPointId
      ? {
          type: "platform_station",
          platform_station: { platform_id: pickupPointId },
        }
      : {
          type: "custom_location",
          custom_location: { details: addressDetails(address) },
        }

    const response = await this.client.createOrder({
      info: {
        operator_request_id: requestKey,
        ...(this.options.merchantId ? { merchant_id: this.options.merchantId } : {}),
        comment: `Medusa order ${stringValue(order?.id) || requestKey}`,
      },
      source: { platform_station: { platform_id: sourceStationId } },
      destination,
      items: items.map((item, index) => ({
        count: Math.max(1, Math.round(numberValue(item.quantity, 1))),
        name: stringValue(item.title) || `Товар ${index + 1}`,
        article: stringValue(item.sku) || `${requestKey}-${index + 1}`,
        billing_details: {
          // The goods are paid on the site; only the delivery is collected on
          // receipt. The assessed price stays real — it is the insured value.
          unit_price: 0,
          assessed_unit_price: Math.max(0, Math.round(numberValue((item as Record<string, unknown>).unit_price) * 100)),
        },
        place_barcode: requestKey,
      })),
      places: [{ physical_dims: parcel, barcode: requestKey }],
      billing_info: {
        // Only a pickup point can collect on receipt; a courier request is
        // rejected if we ask it to, so courier goes out prepaid and Yandex
        // takes nothing from the recipient.
        payment_method: yandexPaymentMethod(Boolean(pickupPointId)),
        delivery_cost: deliveryCostKopecks,
      },
      recipient_info: {
        first_name: stringValue(address?.first_name),
        last_name: stringValue(address?.last_name),
        phone: normalizePhone(stringValue(address?.phone)),
        email: stringValue((order as Record<string, unknown> | undefined)?.email),
      },
      last_mile_policy: pickupPointId ? "self_pickup" : "time_interval",
      particular_items_refuse: false,
      forbid_unboxing: false,
    }).catch((error) => {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        this.mapYandexError(error)
      )
    })

    return {
      data: {
        ...data,
        carrier: "yandex",
        request_id: response.request_id,
        status: "created",
      },
      labels: [],
    }
  }

  /**
   * What Yandex should take from the recipient. The tariff quoted at checkout
   * is preferred — that is the number the buyer agreed to; a fresh quote is
   * only a fallback for orders placed before it was stored.
   */
  private async deliveryCostKopecks(
    data: DeliveryData,
    items: Partial<Omit<FulfillmentItemDTO, "fulfillment">>[],
    order: Partial<FulfillmentOrderDTO> | undefined
  ): Promise<number> {
    const quoted = numberValue(data.quoted_amount, NaN)
    if (Number.isFinite(quoted) && quoted > 0) return Math.round(quoted * 100)

    const shippingAmount = numberValue(
      (order as Record<string, any> | undefined)?.shipping_methods?.[0]?.amount,
      NaN
    )
    if (Number.isFinite(shippingAmount) && shippingAmount > 0) {
      return Math.round(shippingAmount * 100)
    }

    const address = recordValue(order?.shipping_address)
    const quote = await quoteYandexDeliveryEstimate(
      {
        delivery_type: stringValue(data.pickup_point_id) ? "pickup" : "courier",
        pickup_point_id: stringValue(data.pickup_point_id) || undefined,
        city: stringValue(address?.city) || undefined,
        address: stringValue(address?.address_1) || undefined,
        postal_code: stringValue(address?.postal_code) || undefined,
        recipient_pays: true,
        items: (items as Record<string, unknown>[]).map((item) => ({
          unit_price: numberValue(item.unit_price),
          quantity: numberValue(item.quantity, 1),
          variant: { weight: numberValue(item.weight) },
        })),
      },
      this.options
    )
    return Math.round(quote.amount * 100)
  }

  private sourceStationId() {
    return (
      stringValue(this.options.dropOffStationId) || stringValue(this.options.stationId)
    )
  }

  private mapYandexError(error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    if (/not found station/i.test(message)) {
      return "Яндекс Доставка: пункт отгрузки не найден. Для самопривоза на СЦ укажите YANDEX_DELIVERY_DROP_OFF_STATION_ID — station_id сортировочного центра из документации Яндекса."
    }
    if (/pickups are not configured|source_station_is_disabled/i.test(message)) {
      return "Яндекс Доставка: для забора курьером со склада нужен график отгрузок. Для самопривоза на СЦ задайте YANDEX_DELIVERY_DROP_OFF_STATION_ID (ID СЦ, не склада продавца)."
    }
    return message.replace(/^Yandex Delivery \d+:\s*/i, "Яндекс Доставка: ")
  }

  async cancelFulfillment(fulfillment: Record<string, unknown>) {
    const data = recordValue(fulfillment.data) ?? fulfillment
    const requestId = requiredString(data.request_id, "Yandex request ID")
    return this.client.cancelOrder(requestId)
  }

  async createReturnFulfillment(): Promise<CreateFulfillmentResult> {
    throw new Error("Yandex Delivery returns must be initiated for an existing request.")
  }
}

function parcelFromItems(
  items: Partial<Omit<FulfillmentItemDTO, "fulfillment">>[],
  options: YandexDeliveryOptions
) {
  const rows = items as Record<string, unknown>[]
  const weight = rows.reduce(
    (sum, item) => sum + numberValue(item.weight) * numberValue(item.quantity, 1),
    0
  )
  return parcelDimensions(weight, 0, 0, 0, options)
}

function parcelDimensions(
  weightGrams: number,
  lengthMm: number,
  widthMm: number,
  heightMm: number,
  options: YandexDeliveryOptions
) {
  return {
    weight_gross: Math.max(1, Math.ceil(weightGrams || options.defaultWeightGrams || 1_000)),
    dx: Math.max(1, Math.ceil(lengthMm ? lengthMm / 10 : options.defaultLengthCm || 30)),
    dy: Math.max(1, Math.ceil(widthMm ? widthMm / 10 : options.defaultWidthCm || 20)),
    dz: Math.max(1, Math.ceil(heightMm ? heightMm / 10 : options.defaultHeightCm || 10)),
  }
}

function formatAddress(address: unknown) {
  const row = recordValue(address)
  const value = [row?.postal_code, row?.city, row?.address_1, row?.address_2]
    .map(stringValue)
    .filter(Boolean)
    .join(", ")
  return requiredString(value, "shipping address")
}

function addressDetails(address: Record<string, unknown> | undefined) {
  return {
    country: "Россия",
    locality: stringValue(address?.city),
    full_address: formatAddress(address),
    postal_code: stringValue(address?.postal_code),
    comment: stringValue(address?.address_2),
  }
}

function normalizePhone(phone: string) {
  const digits = phone.replace(/\D/g, "")
  return digits ? `+${digits}` : ""
}

function recordValue(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value)
}

function requiredString(value: unknown, label: string) {
  const result = stringValue(value)
  if (!result) throw new Error(`${label} is required.`)
  return result
}

function numberValue(value: unknown, fallback = 0) {
  const result = Number(value)
  return Number.isFinite(result) ? result : fallback
}
