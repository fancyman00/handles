import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { seedStoreContext, authHeaders } from "./helpers/bootstrap"
import { seedCheckout, completeCart } from "./helpers/checkout"
import { registerCustomer } from "./helpers/customer"
import { ensureLoyaltySetup } from "../../src/modules/loyalty/lib"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

jest.setTimeout(180000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    it("applies the earned privilege discount to the next signed-in cart", async () => {
      const ctx = await seedStoreContext(api, getContainer())
      const fx = await seedCheckout(api, ctx)
      await ensureLoyaltySetup(getContainer())
      const customer = await registerCustomer(api, ctx)

      const first = await completeCart(api, ctx, fx, {
        email: customer.email,
        token: customer.token,
        quantity: 10,
      })
      expect(first.type).toBe("order")

      const query = getContainer().resolve(ContainerRegistrationKeys.QUERY)
      const { data: orders } = await query.graph({
        entity: "order",
        fields: ["payment_collections.payments.id"],
        filters: { id: first.order.id },
      })
      const paymentId = (orders[0] as any)?.payment_collections?.[0]?.payments?.[0]?.id
      expect(paymentId).toBeTruthy()
      await api.post(`/admin/payments/${paymentId}/capture`, {}, {
        headers: ctx.adminHeaders,
      })

      const loyalty = await api.get("/store/customers/me/loyalty", {
        headers: authHeaders(ctx, customer.token),
      })
      expect(loyalty.data.loyalty.spent).toBe(50_000)
      expect(loyalty.data.loyalty.percent).toBe(3)

      const nextCart = (
        await api.post(
          "/store/carts",
          { region_id: ctx.regionId, sales_channel_id: ctx.salesChannelId },
          { headers: authHeaders(ctx, customer.token) }
        )
      ).data.cart.id
      const next = await api.post(
        `/store/carts/${nextCart}/line-items?fields=id,+total,+discount_total,*promotions`,
        { variant_id: fx.variantId, quantity: 1 },
        { headers: authHeaders(ctx, customer.token) }
      )

      expect(next.data.cart.promotions).toEqual(
        expect.arrayContaining([expect.objectContaining({ code: "LOYALTY-3" })])
      )
      expect(next.data.cart.discount_total).toBeGreaterThan(0)
    })
  },
})
