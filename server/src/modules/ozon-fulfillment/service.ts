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
    // The buyer types the point in by hand — there is no map_point_id to check,
    // because listing Ozon's points needs a live Seller API key we don't rely on.
    if (pickup && !stringValue(data.pickup_point_address)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Укажите адрес пункта выдачи Ozon."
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

  /**
   * Ozon is shipped by hand, so its tariff is whatever the checkout quoted off
   * Yandex pricing and passed down in `quoted_amount`. We never call the Ozon
   * Seller API here: pricing must not depend on a key the shop may not hold.
   */
  async calculatePrice(
    _optionData: Record<string, unknown>,
    data: OzonSelection,
    _context: CalculateShippingOptionPriceContext
  ): Promise<CalculatedShippingOptionPrice> {
    const quoted = numberValue(data.quoted_amount, NaN)
    return {
      // During option listing Medusa asks for a price before the buyer has
      // entered anything, so an absent quote is normal, not an error.
      calculated_amount: Number.isFinite(quoted) && quoted >= 0 ? quoted : 0,
      is_calculated_price_tax_inclusive: true,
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

function numberValue(value: unknown, fallback = 0) {
  const result = Number(value)
  return Number.isFinite(result) ? result : fallback
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value)
}
