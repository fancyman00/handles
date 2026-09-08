import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  createShippingOptionsWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateProductsWorkflow,
  updateRegionsWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows"

const WAREHOUSE_NAME = "Handles Warehouse"
const FULFILLMENT_SET_NAME = "Handles Russia Delivery"
const ZONE_NAME = "Russia"

const OPTION_NAMES = {
  manual: "Самовывоз / договорная доставка",
  yandexPickup: "Яндекс Доставка — ПВЗ",
  yandexCourier: "Яндекс Доставка — курьер",
  ozonPickup: "Ozon — ПВЗ",
  ozonCourier: "Ozon — курьер",
  wbPickup: "Wildberries — ПВЗ",
} as const

const STORE_RULES = [
  { attribute: "enabled_in_store", value: "true", operator: "eq" as const },
  { attribute: "is_return", value: "false", operator: "eq" as const },
]

/**
 * Idempotent bootstrap: stock location, RU fulfillment zone, shipping options,
 * and region payment providers. Required for storefront checkout to list
 * delivery and payment methods.
 */
export async function ensureCheckoutSetup(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const fulfillment = container.resolve(Modules.FULFILLMENT)
  const regionModule = container.resolve(Modules.REGION)
  const salesChannelModule = container.resolve(Modules.SALES_CHANNEL)
  const storeModule = container.resolve(Modules.STORE)
  const paymentModule = container.resolve(Modules.PAYMENT)
  const stockLocationModule = container.resolve(Modules.STOCK_LOCATION)

  const [store] = await storeModule.listStores({}, { take: 1 })
  if (!store) {
    logger.warn("Checkout setup skipped: no store found.")
    return
  }

  const regions = await regionModule.listRegions({}, { take: 50 })
  const region =
    regions.find((row) => row.currency_code?.toLowerCase() === "rub") ??
    regions.find((row) => /росси|russia|ru/i.test(row.name)) ??
    regions[0]

  if (!region) {
    logger.warn("Checkout setup skipped: no region found.")
    return
  }

  let salesChannels = await salesChannelModule.listSalesChannels({}, { take: 20 })
  if (!salesChannels.length) {
    logger.warn("Checkout setup skipped: no sales channel found.")
    return
  }
  const salesChannel =
    salesChannels.find((row) => row.id === store.default_sales_channel_id) ??
    salesChannels[0]

  const providers = await fulfillment.listFulfillmentProviders({}, { take: 50 })
  const providerIds = providers.map((row) => row.id)
  // "manual-carrier_manual-carrier" also contains "manual", and picking it here
  // would hand Medusa's negotiated option to a provider that rejects it.
  const manualProviderId =
    providerIds.find((id) => id === "manual_manual") ??
    providerIds.find((id) => id.startsWith("manual_")) ??
    "manual_manual"
  const yandexProviderId = providerIds.find((id) => id.includes("yandex"))
  const ozonProviderId = providerIds.find((id) => id.includes("ozon"))
  const manualCarrierProviderId = providerIds.find((id) =>
    id.includes("manual-carrier")
  )

  let [stockLocation] = await stockLocationModule.listStockLocations(
    { name: WAREHOUSE_NAME },
    { take: 1 }
  )

  if (!stockLocation) {
    const { result } = await createStockLocationsWorkflow(container).run({
      input: {
        locations: [
          {
            name: WAREHOUSE_NAME,
            address: {
              address_1: "Склад Handles",
              city: "Москва",
              country_code: "ru",
              postal_code: "101000",
            },
          },
        ],
      },
    })
    stockLocation = result[0]
    logger.info(`Checkout setup: created stock location ${stockLocation.id}`)
  }

  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: store.id },
      update: {
        default_location_id: stockLocation.id,
        default_sales_channel_id: salesChannel.id,
      },
    },
  })

  for (const providerId of providerIds) {
    try {
      await link.create({
        [Modules.STOCK_LOCATION]: { stock_location_id: stockLocation.id },
        [Modules.FULFILLMENT]: { fulfillment_provider_id: providerId },
      })
    } catch {
      // Link already exists.
    }
  }

  let shippingProfiles = await fulfillment.listShippingProfiles(
    { type: "default" },
    { take: 1 }
  )
  let shippingProfile = shippingProfiles[0]
  if (!shippingProfile) {
    const { result } = await createShippingProfilesWorkflow(container).run({
      input: {
        data: [{ name: "Default Shipping Profile", type: "default" }],
      },
    })
    shippingProfile = result[0]
  }

  let fulfillmentSets = await fulfillment.listFulfillmentSets(
    { name: FULFILLMENT_SET_NAME },
    { take: 1, relations: ["service_zones", "service_zones.geo_zones"] }
  )
  let fulfillmentSet = fulfillmentSets[0]

  if (!fulfillmentSet) {
    fulfillmentSet = await fulfillment.createFulfillmentSets({
      name: FULFILLMENT_SET_NAME,
      type: "shipping",
      service_zones: [
        {
          name: ZONE_NAME,
          geo_zones: [{ type: "country", country_code: "ru" }],
        },
      ],
    })
    logger.info(`Checkout setup: created fulfillment set ${fulfillmentSet.id}`)
  }

  try {
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: stockLocation.id },
      [Modules.FULFILLMENT]: { fulfillment_set_id: fulfillmentSet.id },
    })
  } catch {
    // Link already exists.
  }

  await linkSalesChannelsToStockLocationWorkflow(container).run({
    input: {
      id: stockLocation.id,
      add: salesChannels.map((channel) => channel.id),
    },
  })

  let serviceZoneId = fulfillmentSet.service_zones?.[0]?.id
  if (!serviceZoneId) {
    const zones = await fulfillment.listServiceZones(
      { fulfillment_set: { id: fulfillmentSet.id } },
      { take: 1 }
    )
    serviceZoneId = zones[0]?.id
  }

  if (!serviceZoneId) {
    logger.warn("Checkout setup: fulfillment set has no service zone.")
    return
  }

  const existingOptions = await fulfillment.listShippingOptions(
    { service_zone: { id: serviceZoneId } },
    { take: 50 }
  )
  const existingNames = new Set(existingOptions.map((row) => row.name))

  type FlatOption = {
    name: string
    price_type: "flat"
    provider_id: string
    service_zone_id: string
    shipping_profile_id: string
    data?: Record<string, unknown>
    type: { label: string; description: string; code: string }
    prices: (
      | { currency_code: string; amount: number }
      | { region_id: string; amount: number }
    )[]
    rules: typeof STORE_RULES
  }
  type CalculatedOption = {
    name: string
    price_type: "calculated"
    provider_id: string
    service_zone_id: string
    shipping_profile_id: string
    data?: Record<string, unknown>
    type: { label: string; description: string; code: string }
    rules: typeof STORE_RULES
  }

  const flatOptions: FlatOption[] = []
  const calculatedOptions: CalculatedOption[] = []

  if (!existingNames.has(OPTION_NAMES.manual)) {
    flatOptions.push({
      name: OPTION_NAMES.manual,
      price_type: "flat",
      provider_id: manualProviderId,
      service_zone_id: serviceZoneId,
      shipping_profile_id: shippingProfile.id,
      data: { id: "manual-pickup" },
      type: {
        label: "Договорная",
        description: "Самовывоз или доставка по согласованию",
        code: "manual",
      },
      prices: [
        { currency_code: "rub", amount: 0 },
        { region_id: region.id, amount: 0 },
      ],
      rules: STORE_RULES,
    })
  }

  if (!yandexProviderId && !existingNames.has(OPTION_NAMES.yandexPickup)) {
    flatOptions.push({
      name: OPTION_NAMES.yandexPickup,
      price_type: "flat",
      provider_id: manualProviderId,
      service_zone_id: serviceZoneId,
      shipping_profile_id: shippingProfile.id,
      data: { id: "yandex-pickup", delivery_type: "pickup" },
      type: {
        label: "ПВЗ",
        description: "Выбор ПВЗ на карте Яндекс Доставки",
        code: "yandex-pickup",
      },
      prices: [
        { currency_code: "rub", amount: 0 },
        { region_id: region.id, amount: 0 },
      ],
      rules: STORE_RULES,
    })
  }

  if (yandexProviderId && !existingNames.has(OPTION_NAMES.yandexPickup)) {
    calculatedOptions.push({
      name: OPTION_NAMES.yandexPickup,
      price_type: "calculated",
      provider_id: yandexProviderId,
      service_zone_id: serviceZoneId,
      shipping_profile_id: shippingProfile.id,
      data: { id: "yandex-pickup", delivery_type: "pickup" },
      type: {
        label: "ПВЗ",
        description: "Пункт выдачи Яндекс Доставки",
        code: "yandex-pickup",
      },
      rules: STORE_RULES,
    })
  }

  if (yandexProviderId && !existingNames.has(OPTION_NAMES.yandexCourier)) {
    calculatedOptions.push({
      name: OPTION_NAMES.yandexCourier,
      price_type: "calculated",
      provider_id: yandexProviderId,
      service_zone_id: serviceZoneId,
      shipping_profile_id: shippingProfile.id,
      data: { id: "yandex-courier", delivery_type: "courier" },
      type: {
        label: "Курьер",
        description: "Курьер Яндекс Доставки до двери",
        code: "yandex-courier",
      },
      rules: STORE_RULES,
    })
  }

  if (ozonProviderId && !existingNames.has(OPTION_NAMES.ozonPickup)) {
    calculatedOptions.push({
      name: OPTION_NAMES.ozonPickup,
      price_type: "calculated",
      provider_id: ozonProviderId,
      service_zone_id: serviceZoneId,
      shipping_profile_id: shippingProfile.id,
      data: { id: "ozon-pickup", delivery_type: "pickup" },
      type: {
        label: "ПВЗ",
        description: "Пункт выдачи Ozon (отправка вручную через ПВЗ)",
        code: "ozon-pickup",
      },
      rules: STORE_RULES,
    })
  }

  if (ozonProviderId && !existingNames.has(OPTION_NAMES.ozonCourier)) {
    calculatedOptions.push({
      name: OPTION_NAMES.ozonCourier,
      price_type: "calculated",
      provider_id: ozonProviderId,
      service_zone_id: serviceZoneId,
      shipping_profile_id: shippingProfile.id,
      data: { id: "ozon-courier", delivery_type: "courier" },
      type: {
        label: "Курьер",
        description: "Курьер Ozon до двери (отправка вручную через ПВЗ)",
        code: "ozon-courier",
      },
      rules: STORE_RULES,
    })
  }

  if (manualCarrierProviderId && !existingNames.has(OPTION_NAMES.wbPickup)) {
    calculatedOptions.push({
      name: OPTION_NAMES.wbPickup,
      price_type: "calculated",
      provider_id: manualCarrierProviderId,
      service_zone_id: serviceZoneId,
      shipping_profile_id: shippingProfile.id,
      data: { id: "wb-pickup", delivery_type: "pickup", carrier: "wb" },
      type: {
        label: "ПВЗ",
        description: "Пункт выдачи Wildberries (отправка вручную)",
        code: "wb-pickup",
      },
      rules: STORE_RULES,
    })
  }

  if (flatOptions.length) {
    await createShippingOptionsWorkflow(container).run({ input: flatOptions })
  }
  if (calculatedOptions.length) {
    await createShippingOptionsWorkflow(container).run({
      input: calculatedOptions,
    })
  }
  if (flatOptions.length || calculatedOptions.length) {
    logger.info(
      `Checkout setup: created shipping options: ${[
        ...flatOptions,
        ...calculatedOptions,
      ]
        .map((o) => o.name)
        .join(", ")}`
    )
  }

  const productModule = container.resolve(Modules.PRODUCT)
  const products = await productModule.listProducts({}, { take: 500 })
  if (products.length) {
    await updateProductsWorkflow(container).run({
      input: {
        selector: { id: products.map((product) => product.id) },
        update: { shipping_profile_id: shippingProfile.id },
      },
    })
    logger.info(
      `Checkout setup: linked ${products.length} product(s) to shipping profile ${shippingProfile.id}`
    )
  }

  const paymentProviders = (
    await paymentModule.listPaymentProviders({}, { take: 50 })
  ).filter((row) => (row as { is_enabled?: boolean }).is_enabled !== false)
  const paymentIds = paymentProviders.map((row) => row.id)
  const preferredPayments = [
    paymentIds.find((id) => id.includes("manual") && !id.includes("yandex")),
    paymentIds.find((id) => id.includes("system_default")),
  ].filter((id, index, all): id is string => Boolean(id) && all.indexOf(id) === index)
    .slice(0, 1)

  if (!preferredPayments.length) {
    logger.warn(
      `Checkout setup: no manual payment provider among ${paymentIds.join(", ") || "(none)"}`
    )
  }

  if (preferredPayments.length) {
    await updateRegionsWorkflow(container).run({
      input: {
        selector: { id: region.id },
        update: { payment_providers: preferredPayments },
      },
    })
    logger.info(
      `Checkout setup: region ${region.name} payments → ${preferredPayments.join(", ")}`
    )
  }

  // Touch query so remote links are warm after link.create
  await query.graph({
    entity: "stock_location",
    fields: ["id", "name", "fulfillment_providers.id", "fulfillment_sets.id"],
    filters: { id: stockLocation.id },
  })

  logger.info("Checkout setup finished.")
}
