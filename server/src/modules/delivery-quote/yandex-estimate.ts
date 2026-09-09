import { MedusaError } from "@medusajs/framework/utils"
import {
  YandexDeliveryClient,
  yandexOptionsFromEnv,
  yandexPaymentMethod,
  type YandexDeliveryOptions,
} from "../yandex-fulfillment/client"

export type DeliveryEstimateItem = {
  unit_price?: number | string | null
  quantity?: number | string | null
  variant?: {
    weight?: number | string | null
    length?: number | string | null
    width?: number | string | null
    height?: number | string | null
  } | null
}

export type DeliveryEstimateInput = {
  delivery_type?: "pickup" | "courier"
  /**
   * Whether Yandex should collect the fee from the recipient. Ozon/WB are
   * settled with the shop and leave this off; Yandex Delivery sets it, and it
   * still only takes effect at a pickup point — see `yandexPaymentMethod`.
   */
  recipient_pays?: boolean
  /** Yandex platform_station_id — only for Yandex PVZ quotes. */
  pickup_point_id?: string
  city?: string
  address?: string
  postal_code?: string
  items?: DeliveryEstimateItem[]
}

export type DeliveryEstimateResult = {
  amount: number
  delivery_days?: number
  pricing_source: "yandex"
  tariff: "self_pickup" | "time_interval"
}

/** Quotes delivery cost via Yandex pricing API (used for Ozon/WB manual shipping). */
export async function quoteYandexDeliveryEstimate(
  input: DeliveryEstimateInput,
  options: YandexDeliveryOptions = yandexOptionsFromEnv()
): Promise<DeliveryEstimateResult> {
  if (!String(options.token ?? "").trim()) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "YANDEX_DELIVERY_TOKEN нужен для расчёта стоимости доставки."
    )
  }

  const sourceStationId =
    String(options.dropOffStationId ?? "").trim() ||
    String(options.stationId ?? "").trim()
  if (!sourceStationId) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Задайте YANDEX_DELIVERY_DROP_OFF_STATION_ID для расчёта доставки."
    )
  }

  const pickup = input.delivery_type !== "courier"
  const yandexPickupId = String(input.pickup_point_id ?? "").trim()
  const addressLine = formatDestinationAddress(input)

  if (pickup && !yandexPickupId && !addressLine) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Укажите пункт выдачи или адрес для расчёта доставки."
    )
  }
  if (!pickup && !addressLine) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Укажите адрес для расчёта курьерской доставки."
    )
  }

  const parcel = parcelFromItems(input.items ?? [], options)
  const total = (input.items ?? []).reduce(
    (sum, item) =>
      sum + numberValue(item.unit_price) * numberValue(item.quantity, 1),
    0
  )

  const destination =
    pickup && yandexPickupId
      ? { platform_station_id: yandexPickupId }
      : { address: addressLine }

  const client = new YandexDeliveryClient(options)
  const quote = await client.calculatePrice({
    source: { platform_station_id: sourceStationId },
    destination,
    tariff: pickup && yandexPickupId ? "self_pickup" : "time_interval",
    total_weight: parcel.weight_gross,
    total_assessed_price: Math.max(0, Math.round(total * 100)),
    client_price: 0,
    payment_method: yandexPaymentMethod(
      Boolean(input.recipient_pays) && pickup && Boolean(yandexPickupId)
    ),
    places: [{ physical_dims: parcel }],
  })

  const amount = Number.parseFloat(quote.pricing_total)
  if (!Number.isFinite(amount)) {
    throw new Error(`Yandex Delivery returned an invalid price: ${quote.pricing_total}`)
  }

  return {
    amount,
    delivery_days: quote.delivery_days,
    pricing_source: "yandex",
    tariff: pickup && yandexPickupId ? "self_pickup" : "time_interval",
  }
}

export function mapYandexEstimateError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  if (/not found station/i.test(message)) {
    return "Яндекс Доставка: пункт отгрузки не найден. Проверьте YANDEX_DELIVERY_DROP_OFF_STATION_ID."
  }
  return message.replace(/^Yandex Delivery \d+:\s*/i, "Яндекс Доставка: ")
}

function formatDestinationAddress(input: DeliveryEstimateInput) {
  return [input.postal_code, input.city, input.address]
    .map(stringValue)
    .filter(Boolean)
    .join(", ")
}

function parcelFromItems(items: DeliveryEstimateItem[], options: YandexDeliveryOptions) {
  const weight = items.reduce(
    (sum, item) =>
      sum + numberValue(item.variant?.weight) * numberValue(item.quantity, 1),
    0
  )
  const length = Math.max(0, ...items.map((item) => numberValue(item.variant?.length)))
  const width = Math.max(0, ...items.map((item) => numberValue(item.variant?.width)))
  const height = items.reduce(
    (sum, item) =>
      sum + numberValue(item.variant?.height) * numberValue(item.quantity, 1),
    0
  )
  return {
    weight_gross: Math.max(1, Math.ceil(weight || options.defaultWeightGrams || 1_000)),
    dx: Math.max(1, Math.ceil(length ? length / 10 : options.defaultLengthCm || 30)),
    dy: Math.max(1, Math.ceil(width ? width / 10 : options.defaultWidthCm || 20)),
    dz: Math.max(1, Math.ceil(height ? height / 10 : options.defaultHeightCm || 10)),
  }
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value)
}

function numberValue(value: unknown, fallback = 0) {
  const result = Number(value)
  return Number.isFinite(result) ? result : fallback
}
