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
  OzonDeliveryClient,
  type OzonDeliveryOptions,
} from "./client"
import {
  extractOzonQuote,
  resolveOzonSkuMap,
  resolveOzonWarehouseId,
} from "./helpers"

type OzonSelection = Record<string, unknown> & {
  map_point_id?: number | string
  delivery_schema?: string
  warehouse_id?: number | string
  delivery_method_id?: number | string
  timeslot_id?: number | string
  delivery_type?: string
  logistic_date_from?: string
  logistic_date_to?: string
  quoted_amount?: number | string
  order_number?: string
  posting_number?: string
}

export default class OzonFulfillmentService extends AbstractFulfillmentProviderService {
  static identifier = "ozon"
  private readonly client: OzonDeliveryClient

  constructor(
    _container: Record<string, unknown>,
    private readonly options: OzonDeliveryOptions
  ) {
    super()
    this.client = new OzonDeliveryClient(options)
  }

  static validateOptions(options: Record<string, unknown>) {
    const missing = ["apiUrl", "clientId", "apiKey"].filter(
      (key) => !String(options[key] ?? "").trim()
    )
    if (missing.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Ozon Delivery options are missing: ${missing.join(", ")}`
      )
    }
  }

  async getFulfillmentOptions(): Promise<FulfillmentOption[]> {
    return [
      { id: "ozon-pickup", delivery_type: "pickup" },
      { id: "ozon-courier", delivery_type: "courier" },
    ]
  }

  async validateFulfillmentData(
    optionData: Record<string, unknown>,
    data: OzonSelection,
    _context: ValidateFulfillmentDataContext
  ) {
    const service = String(optionData.id ?? "")
    const pickup = service === "ozon-pickup"
    if (pickup && !positiveInteger(data.map_point_id)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Выберите пункт выдачи Ozon."
      )
    }
    if (!positiveInteger(data.warehouse_id) || !positiveInteger(data.delivery_method_id)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Сначала рассчитайте доставку Ozon для выбранного адреса или ПВЗ."
      )
    }
    return {
      ...data,
      carrier: "ozon",
      service,
      delivery_type: pickup ? "pickup" : "courier",
    }
  }

  async validateOption(data: Record<string, unknown>): Promise<boolean> {
    return data.id === "ozon-pickup" || data.id === "ozon-courier"
  }

  async canCalculate(): Promise<boolean> {
    return true
  }

  async calculatePrice(
    optionData: Record<string, unknown>,
    data: OzonSelection,
    context: CalculateShippingOptionPriceContext
  ): Promise<CalculatedShippingOptionPrice> {
    const pickup = optionData.id === "ozon-pickup"
    const quoted = numberValue(data.quoted_amount, NaN)
    if (Number.isFinite(quoted) && quoted >= 0) {
      return {
        calculated_amount: quoted,
        is_calculated_price_tax_inclusive: true,
      }
    }

    // During option listing Medusa asks for a price before the customer picks a PVZ/slot.
    if (pickup && !positiveInteger(data.map_point_id)) {
      return { calculated_amount: 0, is_calculated_price_tax_inclusive: true }
    }
    const shippingAddress = asRecord(context.shipping_address)
    if (!pickup && !hasAddress(shippingAddress)) {
      return { calculated_amount: 0, is_calculated_price_tax_inclusive: true }
    }

    const warehouseId = await resolveOzonWarehouseId(this.client, this.options, data)
    const cartItems = (context.items ?? []) as unknown as Record<string, unknown>[]
    const skuMap = await resolveOzonSkuMap(this.client, cartItems)
    const items = cartItems.map((item) => {
      const offer = stringValue(item.sku)
      const sku = skuMap.get(offer.toUpperCase())
      if (!sku) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Ozon SKU не найден для артикула ${offer || "(пусто)"}. Создайте карточку в кабинете Ozon с тем же offer_id или задайте metadata.ozon_sku.`
        )
      }
      return {
        sku,
        quantity: Math.max(1, Math.round(numberValue(item.quantity, 1))),
      }
    })

    const response = await this.client.deliveryCheckout({
      delivery_schema: "FBS",
      warehouse_id: warehouseId,
      items,
      delivery: pickup
        ? { pick_up: { map_point_id: positiveInteger(data.map_point_id) } }
        : {
            courier: {
              address: formatAddress(shippingAddress),
              city: stringValue(shippingAddress?.city),
              country: "RU",
            },
          },
    })

    const quote = extractOzonQuote(response, pickup ? "PVZ" : "COURIER")
    if (!quote) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Ozon не вернул доступный вариант доставки для выбранного адреса."
      )
    }
    return {
      calculated_amount: quote.amount,
      is_calculated_price_tax_inclusive: true,
    }
  }

  async createFulfillment(
    data: OzonSelection,
    items: Partial<Omit<FulfillmentItemDTO, "fulfillment">>[],
    order: Partial<FulfillmentOrderDTO> | undefined,
    _fulfillment: Partial<Omit<FulfillmentDTO, "provider_id" | "data" | "items">>
  ): Promise<CreateFulfillmentResult> {
    const deliveryMethodId = positiveInteger(data.delivery_method_id)
    const warehouseId = positiveInteger(data.warehouse_id)
    if (!deliveryMethodId || !warehouseId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Ozon delivery option has expired or was not selected in checkout."
      )
    }

    const rows = items as Record<string, unknown>[]
    const skuMap = await resolveOzonSkuMap(this.client, rows)
    const ozonItems = rows.map((item) => {
      const offer = stringValue(item.sku)
      const sku =
        positiveInteger(item.ozon_sku) ||
        positiveInteger(recordValue(item.metadata)?.ozon_sku) ||
        skuMap.get(offer.toUpperCase()) ||
        0
      if (!sku) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Ozon SKU is missing for item ${String(item.title ?? item.id ?? offer)}.`
        )
      }
      const amount = numberValue(item.unit_price)
      return {
        sku,
        quantity: Math.max(1, Math.round(numberValue(item.quantity, 1))),
        price: money(amount),
      }
    })
    const address = recordValue((order as Record<string, unknown> | undefined)?.shipping_address)
    const response = await this.client.createOrder({
      buyer: {
        first_name: stringValue(address?.first_name),
        last_name: stringValue(address?.last_name),
        phone: normalizePhone(stringValue(address?.phone)),
      },
      delivery: data.map_point_id
        ? { pick_up: { map_point_id: positiveInteger(data.map_point_id) } }
        : {
            courier: {
              address: formatAddress(address),
              city: stringValue(address?.city),
              country: "RU",
              house_number: stringValue(address?.address_2) || "1",
            },
          },
      delivery_schema: allowValue(data.delivery_schema, ["FBO", "FBS"], "FBS"),
      splits: [
        {
          delivery_method: {
            delivery_method_id: deliveryMethodId,
            ...(positiveInteger(data.timeslot_id)
              ? { timeslot_id: positiveInteger(data.timeslot_id) }
              : {}),
            ...(data.logistic_date_from && data.logistic_date_to
              ? {
                  logistic_date_range: {
                    from: data.logistic_date_from,
                    to: data.logistic_date_to,
                  },
                }
              : {}),
            delivery_type: stringValue(data.delivery_type).toUpperCase() || "PVZ",
          },
          items: ozonItems,
          warehouse_id: warehouseId,
        },
      ],
    })

    const orderNumber = stringValue(response.order_number ?? response.order_id)
    const postingNumber = extractPostingNumber(response)
    return {
      data: {
        ...data,
        carrier: "ozon",
        order_number: orderNumber,
        posting_number: postingNumber,
        status: "created",
      },
      labels: postingNumber
        ? [{ tracking_number: postingNumber, tracking_url: "", label_url: "" }]
        : [],
    }
  }

  async cancelFulfillment(fulfillment: Record<string, unknown>) {
    const data = recordValue(fulfillment.data) ?? fulfillment
    const posting = stringValue(data.posting_number)
    if (posting) return this.client.cancelPosting(posting)
    const order = stringValue(data.order_number)
    if (order) return this.client.cancelOrder(order)
    throw new Error("Ozon order or posting number is missing.")
  }

  async createReturnFulfillment(): Promise<CreateFulfillmentResult> {
    throw new Error("Ozon returns must be created for an existing posting.")
  }
}

function extractPostingNumber(response: Record<string, unknown>) {
  const direct = stringValue(response.posting_number)
  if (direct) return direct
  const postings = Array.isArray(response.postings) ? response.postings : []
  return stringValue(recordValue(postings[0])?.posting_number)
}

function money(amount: number) {
  const units = Math.trunc(amount)
  return { currency_code: "RUB", units, nanos: Math.round((amount - units) * 1e9) }
}

function formatAddress(address: Record<string, unknown> | undefined) {
  return [address?.postal_code, address?.city, address?.address_1, address?.address_2]
    .map(stringValue)
    .filter(Boolean)
    .join(", ")
}

function hasAddress(address: Record<string, unknown> | undefined) {
  return Boolean(stringValue(address?.city) && stringValue(address?.address_1))
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return recordValue(value)
}

function normalizePhone(phone: string) {
  return phone.replace(/\D/g, "")
}

function positiveInteger(value: unknown) {
  const result = Number(value)
  return Number.isSafeInteger(result) && result > 0 ? result : 0
}

function numberValue(value: unknown, fallback = 0) {
  const result = Number(value)
  return Number.isFinite(result) ? result : fallback
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value)
}

function recordValue(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

function allowValue(value: unknown, allowed: string[], fallback: string) {
  const normalized = stringValue(value).toUpperCase()
  return allowed.includes(normalized) ? normalized : fallback
}
