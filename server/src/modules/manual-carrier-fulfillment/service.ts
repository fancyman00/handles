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
  mapYandexEstimateError,
  quoteYandexDeliveryEstimate,
} from "../delivery-quote/yandex-estimate"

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

  async calculatePrice(
    optionData: Record<string, unknown>,
    data: ManualCarrierData,
    context: CalculateShippingOptionPriceContext
  ): Promise<CalculatedShippingOptionPrice> {
    const quoted = numberValue(data.quoted_amount, NaN)
    if (Number.isFinite(quoted) && quoted >= 0) {
      return {
        calculated_amount: quoted,
        is_calculated_price_tax_inclusive: true,
      }
    }

    if (optionData.id === "wb-pickup" && !stringValue(data.pickup_point_address)) {
      return { calculated_amount: 0, is_calculated_price_tax_inclusive: true }
    }

    const shippingAddress = asRecord(context.shipping_address)
    const amount = await this.estimateAmount({
      delivery_type: "pickup",
      city: stringValue(data.pickup_point_city) || stringValue(shippingAddress?.city),
      address: stringValue(data.pickup_point_address),
      postal_code:
        stringValue(data.pickup_point_postal_code) ||
        stringValue(shippingAddress?.postal_code),
      items: context.items,
    })

    return { calculated_amount: amount, is_calculated_price_tax_inclusive: true }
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

  private async estimateAmount(input: {
    delivery_type: "pickup" | "courier"
    city?: string
    address?: string
    postal_code?: string
    items: CalculateShippingOptionPriceContext["items"]
  }) {
    try {
      const quote = await quoteYandexDeliveryEstimate({
        delivery_type: input.delivery_type,
        city: input.city,
        address: input.address,
        postal_code: input.postal_code,
        items: input.items.map((item) => ({
          unit_price: numberValue(item.unit_price),
          quantity: numberValue(item.quantity, 1),
          variant: item.variant,
        })),
      })
      return quote.amount
    } catch (error) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        mapYandexEstimateError(error)
      )
    }
  }
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value)
}

function numberValue(value: unknown, fallback = 0) {
  const result = Number(value)
  return Number.isFinite(result) ? result : fallback
}
