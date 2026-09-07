import { AbstractFulfillmentProviderService, MedusaError } from "@medusajs/framework/utils"
import type {
  CalculatedShippingOptionPrice,
  CalculateShippingOptionPriceContext,
  CreateFulfillmentResult,
  FulfillmentDTO,
  FulfillmentItemDTO,
  FulfillmentOption,
  FulfillmentOrderDTO,
  ValidateFulfillmentDataContext,
} from "@medusajs/framework/types"
import {
  YandexDeliveryClient,
  type YandexDeliveryOptions,
} from "./client"

type DeliveryData = Record<string, unknown> & {
  pickup_point_id?: string
  pickup_point_name?: string
  delivery_type?: "pickup" | "courier"
  request_id?: string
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

  async calculatePrice(
    optionData: Record<string, unknown>,
    data: DeliveryData,
    context: CalculateShippingOptionPriceContext
  ): Promise<CalculatedShippingOptionPrice> {
    const pickup = optionData.id === "yandex-pickup"
    // During option listing Medusa asks for a price before the customer picks a PVZ.
    // Return a provisional zero; the real quote is calculated when the method is added.
    if (pickup && !stringValue(data.pickup_point_id)) {
      return { calculated_amount: 0, is_calculated_price_tax_inclusive: true }
    }
    const sourceStationId = this.sourceStationId()
    if (!sourceStationId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Задайте YANDEX_DELIVERY_DROP_OFF_STATION_ID (СЦ для самопривоза) или YANDEX_DELIVERY_STATION_ID."
      )
    }

    const destination = pickup
      ? { platform_station_id: requiredString(data.pickup_point_id, "Yandex pickup point") }
      : { address: formatAddress(context.shipping_address) }
    const parcel = parcelFromCart(context, this.options)
    const total = context.items.reduce(
      (sum, item) => sum + numberValue(item.unit_price) * numberValue(item.quantity, 1),
      0
    )

    const quote = await this.client.calculatePrice({
      source: { platform_station_id: sourceStationId },
      destination,
      tariff: pickup ? "self_pickup" : "time_interval",
      total_weight: parcel.weight_gross,
      total_assessed_price: Math.max(0, Math.round(total * 100)),
      client_price: 0,
      payment_method: "already_paid",
      places: [{ physical_dims: parcel }],
    }).catch((error) => {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        this.mapYandexError(error)
      )
    })

    const amount = Number.parseFloat(quote.pricing_total)
    if (!Number.isFinite(amount)) {
      throw new Error(`Yandex Delivery returned an invalid price: ${quote.pricing_total}`)
    }
    return { calculated_amount: amount, is_calculated_price_tax_inclusive: true }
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
          unit_price: Math.max(0, Math.round(numberValue((item as Record<string, unknown>).unit_price) * 100)),
          assessed_unit_price: Math.max(0, Math.round(numberValue((item as Record<string, unknown>).unit_price) * 100)),
        },
        place_barcode: requestKey,
      })),
      places: [{ physical_dims: parcel, barcode: requestKey }],
      billing_info: { payment_method: "already_paid", delivery_cost: 0 },
      recipient_info: {
        first_name: stringValue(address?.first_name),
        last_name: stringValue(address?.last_name),
        phone: normalizePhone(stringValue(address?.phone)),
        email: stringValue((order as Record<string, unknown> | undefined)?.email),
      },
      last_mile_policy: pickupPointId ? "self_pickup" : "time_interval",
      particular_items_refuse: false,
      forbid_unboxing: false,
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

function parcelFromCart(context: CalculateShippingOptionPriceContext, options: YandexDeliveryOptions) {
  const items = context.items
  const weight = items.reduce(
    (sum, item) => sum + numberValue(item.variant?.weight) * numberValue(item.quantity, 1),
    0
  )
  const length = Math.max(0, ...items.map((item) => numberValue(item.variant?.length)))
  const width = Math.max(0, ...items.map((item) => numberValue(item.variant?.width)))
  const height = items.reduce(
    (sum, item) => sum + numberValue(item.variant?.height) * numberValue(item.quantity, 1),
    0
  )
  return parcelDimensions(weight, length, width, height, options)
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
