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

type ManualCarrierData = Record<string, unknown> & {
  pickup_point_id?: string
  pickup_point_name?: string
  pickup_point_address?: string
  pickup_point_city?: string
  pickup_point_postal_code?: string
  delivery_type?: "pickup" | "courier"
  quoted_amount?: number | string
  carrier?: string
}

export default class ManualCarrierFulfillmentService extends AbstractFulfillmentProviderService {
  static identifier = "manual-carrier"

  async getFulfillmentOptions(): Promise<FulfillmentOption[]> {
    return [{ id: "wb-pickup", delivery_type: "pickup", carrier: "wb" }]
  }

  async validateFulfillmentData(
    optionData: Record<string, unknown>,
    data: ManualCarrierData,
    _context: ValidateFulfillmentDataContext
  ) {
    const service = String(optionData.id ?? "")
    if (service === "wb-pickup" && !stringValue(data.pickup_point_address)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Укажите адрес пункта выдачи Wildberries."
      )
    }
    return {
      ...data,
      carrier: stringValue(data.carrier) || "wb",
      service,
      delivery_type: "pickup",
      manual_fulfillment: true,
    }
  }

  async validateOption(data: Record<string, unknown>): Promise<boolean> {
    return data.id === "wb-pickup"
  }

  async canCalculate(): Promise<boolean> {
    return true
  }

  /**
   * Zero, always: the tariff is settled with the manager off-site, so it never
   * enters the order total. Nothing is quoted at checkout any more either.
   */
  async calculatePrice(): Promise<CalculatedShippingOptionPrice> {
    return { calculated_amount: 0, is_calculated_price_tax_inclusive: true }
  }

  async createFulfillment(
    data: ManualCarrierData,
    _items: Partial<Omit<FulfillmentItemDTO, "fulfillment">>[],
    order: Partial<FulfillmentOrderDTO> | undefined,
    _fulfillment: Partial<Omit<FulfillmentDTO, "provider_id" | "data" | "items">>
  ): Promise<CreateFulfillmentResult> {
    return {
      data: {
        ...data,
        carrier: stringValue(data.carrier) || "wb",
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
    throw new Error("Manual carrier returns are processed outside the API.")
  }

}


function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value)
}

