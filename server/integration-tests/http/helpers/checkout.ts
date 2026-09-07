import { StoreContext } from "./bootstrap"

export type CheckoutFixtures = {
  variantId: string
  variantId2: string
  productId: string
  shippingOptionId: string
  stockLocationId: string
}

/**
 * Build everything a cart needs to be completed — a priced product variant
 * (inventory off), a RUB stock location, a flat-rate manual shipping option,
 * and the system payment provider on the region — over the admin HTTP API so
 * the server-side workflows wire the price sets and links correctly.
 */
export async function seedCheckout(
  api: any,
  ctx: StoreContext
): Promise<CheckoutFixtures> {
  const h = ctx.adminHeaders

  const stockLocation = (
    await api.post(
      "/admin/stock-locations",
      {
        name: `Warehouse ${Date.now()}`,
        address: { address_1: "Склад", city: "Москва", country_code: "ru" },
      },
      { headers: h }
    )
  ).data.stock_location
  const stockLocationId = stockLocation.id

  await api.post(
    `/admin/stock-locations/${stockLocationId}/sales-channels`,
    { add: [ctx.salesChannelId] },
    { headers: h }
  )

  const providers = (
    await api.get(
      `/admin/fulfillment-providers?stock_location_id=${stockLocationId}`,
      { headers: h }
    ).catch(() => ({ data: { fulfillment_providers: [] } }))
  ).data.fulfillment_providers
  const manualProviderId =
    providers.map((p: any) => p.id).find((id: string) => id.includes("manual")) ??
    "manual_manual"

  await api.post(
    `/admin/stock-locations/${stockLocationId}/fulfillment-providers`,
    { add: [manualProviderId] },
    { headers: h }
  )

  const shippingProfile = (
    await api.get(`/admin/shipping-profiles?type=default`, { headers: h })
  ).data.shipping_profiles[0]
  const shippingProfileId =
    shippingProfile?.id ??
    (
      await api.post(
        "/admin/shipping-profiles",
        { name: "Default", type: "default" },
        { headers: h }
      )
    ).data.shipping_profile.id

  await api.post(
    `/admin/stock-locations/${stockLocationId}/fulfillment-sets`,
    { name: `Delivery ${Date.now()}`, type: "shipping" },
    { headers: h }
  )
  const fulfillmentSet = (
    await api.get(
      `/admin/stock-locations/${stockLocationId}?fields=id,*fulfillment_sets`,
      { headers: h }
    )
  ).data.stock_location.fulfillment_sets.at(-1)

  const serviceZone = (
    await api.post(
      `/admin/fulfillment-sets/${fulfillmentSet.id}/service-zones`,
      {
        name: "Russia",
        geo_zones: [{ type: "country", country_code: "ru" }],
      },
      { headers: h }
    )
  ).data.fulfillment_set.service_zones.at(-1)

  const shippingOption = (
    await api.post(
      "/admin/shipping-options",
      {
        name: "Тестовая доставка",
        price_type: "flat",
        provider_id: manualProviderId,
        service_zone_id: serviceZone.id,
        shipping_profile_id: shippingProfileId,
        type: { label: "Тест", description: "Тест", code: "test" },
        prices: [{ currency_code: "rub", amount: 0 }],
        rules: [
          { attribute: "enabled_in_store", value: "true", operator: "eq" },
          { attribute: "is_return", value: "false", operator: "eq" },
        ],
      },
      { headers: h }
    )
  ).data.shipping_option

  const product = (
    await api.post(
      "/admin/products",
      {
        title: `Ручка ${Date.now()}`,
        handle: `test-handle-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        status: "published",
        shipping_profile_id: shippingProfileId,
        sales_channels: [{ id: ctx.salesChannelId }],
        options: [{ title: "Default", values: ["Default"] }],
        variants: [
          {
            title: "Default",
            sku: `SKU-${Date.now()}`,
            manage_inventory: false,
            options: { Default: "Default" },
            prices: [{ currency_code: "rub", amount: 5000 }],
          },
        ],
      },
      { headers: h }
    )
  ).data.product

  const product2 = (
    await api.post(
      "/admin/products",
      {
        title: `Ручка 2 ${Date.now()}`,
        handle: `test-handle2-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        status: "published",
        shipping_profile_id: shippingProfileId,
        sales_channels: [{ id: ctx.salesChannelId }],
        options: [{ title: "Default", values: ["Default"] }],
        variants: [
          {
            title: "Default",
            sku: `SKU2-${Date.now()}`,
            manage_inventory: false,
            options: { Default: "Default" },
            prices: [{ currency_code: "rub", amount: 3000 }],
          },
        ],
      },
      { headers: h }
    )
  ).data.product

  return {
    variantId: product.variants[0].id,
    variantId2: product2.variants[0].id,
    productId: product.id,
    shippingOptionId: shippingOption.id,
    stockLocationId,
  }
}

/**
 * Drive a cart all the way to a completed Order over the store HTTP API.
 * Pass `token` to place the Order as a signed-in Customer.
 */
export async function completeCart(
  api: any,
  ctx: StoreContext,
  fx: CheckoutFixtures,
  opts: {
    email: string
    quantity?: number
    cartId?: string
    token?: string
    shippingAddress?: Record<string, unknown>
  }
): Promise<any> {
  const headers = opts.token
    ? { ...ctx.headers, authorization: `Bearer ${opts.token}` }
    : ctx.headers

  let cartId = opts.cartId
  if (!cartId) {
    const cart = await api.post(
      "/store/carts",
      {
        region_id: ctx.regionId,
        sales_channel_id: ctx.salesChannelId,
        email: opts.email,
      },
      { headers }
    )
    cartId = cart.data.cart.id
    await api.post(
      `/store/carts/${cartId}/line-items`,
      { variant_id: fx.variantId, quantity: opts.quantity ?? 1 },
      { headers }
    )
  }

  await api.post(
    `/store/carts/${cartId}`,
    {
      email: opts.email,
      // The storefront marks carts completed while signed in so the Cabinet can
      // separate them from Guest Orders before the email is Verified (#4).
      ...(opts.token ? { metadata: { placed_signed_in: true } } : {}),
      shipping_address: opts.shippingAddress ?? {
        first_name: "Guest",
        last_name: "Buyer",
        address_1: "ул. Тестовая, 1",
        city: "Москва",
        country_code: "ru",
        postal_code: "101000",
        phone: "+79990000000",
      },
    },
    { headers }
  )

  await api.post(
    `/store/carts/${cartId}/shipping-methods`,
    { option_id: fx.shippingOptionId },
    { headers }
  )

  const collection = await api.post(
    `/store/payment-collections`,
    { cart_id: cartId },
    { headers }
  )
  await api.post(
    `/store/payment-collections/${collection.data.payment_collection.id}/payment-sessions`,
    { provider_id: "pp_system_default" },
    { headers }
  )

  const completed = await api.post(
    `/store/carts/${cartId}/complete`,
    {},
    { headers }
  )
  return completed.data
}

export { completeCart as completeGuestCart }
