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
import { OzonDeliveryClient, type OzonDeliveryOptions } from "./client"

type OzonSelection = Record<string, unknown> & {
  map_point_id?: number | string
  delivery_schema?: string
  warehouse_id?: number | string
  delivery_method_id?: number | string
  timeslot_id?: number | string
  delivery_type?: string
  logistic_date_from?: string
  logistic_date_to?: string
  order_number?: string
  posting_number?: string
}

export default class OzonFulfillmentService extends AbstractFulfillmentProviderService {
  static identifier = "ozon"
  private readonly client: OzonDeliveryClient

  constructor(_container: Record<string, unknown>, options: OzonDeliveryOptions) {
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
    return {
      ...data,
      carrier: "ozon",
      service,
      delivery_type: service === "ozon-pickup" ? "pickup" : "courier",
    }
  }

  async validateOption(data: Record<string, unknown>): Promise<boolean> {
    return data.id === "ozon-pickup" || data.id === "ozon-courier"
  }

  // Ozon checkout depends on Ozon SKU, warehouse and a short-lived delivery slot.
  // The selected slot is attached by the storefront and used at fulfillment time.
  async canCalculate(): Promise<boolean> {
    return false
  }

  async calculatePrice(
    _optionData: Record<string, unknown>,
    _data: Record<string, unknown>,
    _context: CalculateShippingOptionPriceContext
  ): Promise<CalculatedShippingOptionPrice> {
    throw new Error("Ozon price is taken from the selected Ozon checkout option.")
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
    const ozonItems = rows.map((item) => {
      const sku = positiveInteger(item.sku)
      if (!sku) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Ozon SKU is missing for item ${String(item.title ?? item.id ?? "")}.`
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
        : { courier: { address: formatAddress(address) } },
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
