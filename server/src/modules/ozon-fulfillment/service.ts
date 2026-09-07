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
  mapOzonQuoteError,
  quoteOzonDeliveryEstimate,
} from "../delivery-quote/ozon-estimate"

type OzonSelection = Record<string, unknown> & {
  map_point_id?: number | string
  pickup_point_name?: string
  pickup_point_address?: string
  pickup_point_city?: string
  pickup_point_postal_code?: string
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
  manual_fulfillment?: boolean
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
    return {
      ...data,
      carrier: "ozon",
      service,
      delivery_type: pickup ? "pickup" : "courier",
      manual_fulfillment: true,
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

    try {
      const quote = await quoteOzonDeliveryEstimate(this.client, this.options, {
        delivery_type: pickup ? "pickup" : "courier",
        map_point_id: data.map_point_id,
        city: pickup
          ? stringValue(data.pickup_point_city) || stringValue(shippingAddress?.city)
          : stringValue(shippingAddress?.city),
        address: pickup
          ? stringValue(data.pickup_point_address) ||
            stringValue(data.pickup_point_name) ||
            formatAddress(shippingAddress)
          : stringValue(shippingAddress?.address_1),
        postal_code: pickup
          ? stringValue(data.pickup_point_postal_code) ||
            stringValue(shippingAddress?.postal_code)
          : stringValue(shippingAddress?.postal_code),
        items: (context.items ?? []).map((item) => {
          const row = item as unknown as Record<string, unknown>
          const variant = recordValue(row.variant)
          return {
            sku: stringValue(row.sku ?? variant?.sku),
            quantity: numberValue(row.quantity, 1),
            metadata: recordValue(variant?.metadata ?? row.metadata),
          }
        }),
      })
      return {
        calculated_amount: quote.amount,
        is_calculated_price_tax_inclusive: true,
      }
    } catch (error) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        mapOzonQuoteError(error)
      )
    }
  }

  async createFulfillment(
    data: OzonSelection,
    _items: Partial<Omit<FulfillmentItemDTO, "fulfillment">>[],
    order: Partial<FulfillmentOrderDTO> | undefined,
    _fulfillment: Partial<Omit<FulfillmentDTO, "provider_id" | "data" | "items">>
  ): Promise<CreateFulfillmentResult> {
    return {
      data: {
        ...data,
        carrier: "ozon",
        status: "manual_pending",
        manual_fulfillment: true,
        order_id: stringValue(order?.id),
      },
      labels: [],
    }
  }

  async cancelFulfillment(_fulfillment: Record<string, unknown>) {
    return {}
  }

  async createReturnFulfillment(): Promise<CreateFulfillmentResult> {
    throw new Error("Ozon returns must be created for an existing posting.")
  }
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
