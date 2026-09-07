import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { seedStoreContext, StoreContext } from "./helpers/bootstrap"
import { seedCheckout, completeGuestCart } from "./helpers/checkout"

jest.setTimeout(120000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    it("a guest can complete a cart into an order over HTTP", async () => {
      const ctx: StoreContext = await seedStoreContext(api, getContainer())
      const fx = await seedCheckout(api, ctx)

      const result = await completeGuestCart(api, ctx, fx, {
        email: "guest@example.com",
      })
      expect(result.type).toEqual("order")
      expect(result.order.id).toMatch(/^order_/)
      expect(result.order.email).toEqual("guest@example.com")
    })
  },
})
