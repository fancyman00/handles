import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"
import { seedStoreContext, authHeaders, StoreContext } from "./helpers/bootstrap"
import { seedCheckout, completeCart, CheckoutFixtures } from "./helpers/checkout"
import { registerCustomer } from "./helpers/customer"

jest.setTimeout(180000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let ctx: StoreContext
    let fx: CheckoutFixtures

    beforeEach(async () => {
      ctx = await seedStoreContext(api, getContainer())
      fx = await seedCheckout(api, ctx)
    })

    describe("Signed-in Customer sees Orders + cart merge (#3)", () => {
      it("merges a guest cart into the Customer's existing cart, summing shared variants", async () => {
        const customer = await registerCustomer(api, ctx)

        // The Customer already owns a cart: variant1 x1 and variant2 x1.
        const ownedCart = (
          await api.post(
            "/store/carts",
            { region_id: ctx.regionId, sales_channel_id: ctx.salesChannelId },
            { headers: authHeaders(ctx, customer.token) }
          )
        ).data.cart.id
        await api.post(
          `/store/carts/${ownedCart}/line-items`,
          { variant_id: fx.variantId, quantity: 1 },
          { headers: authHeaders(ctx, customer.token) }
        )
        await api.post(
          `/store/carts/${ownedCart}/line-items`,
          { variant_id: fx.variantId2, quantity: 1 },
          { headers: authHeaders(ctx, customer.token) }
        )

        // A fresh guest cart with variant1 x2.
        const guestCart = (
          await api.post(
            "/store/carts",
            { region_id: ctx.regionId, sales_channel_id: ctx.salesChannelId },
            { headers: ctx.headers }
          )
        ).data.cart.id
        await api.post(
          `/store/carts/${guestCart}/line-items`,
          { variant_id: fx.variantId, quantity: 2 },
          { headers: ctx.headers }
        )

        // Sign-in-time merge: fold the owned cart into the guest cart.
        const merged = (
          await api.post(
            `/store/carts/${guestCart}/merge`,
            {},
            { headers: authHeaders(ctx, customer.token) }
          )
        ).data.cart

        expect(merged.customer_id).toEqual(customer.customerId)
        const byVariant: Record<string, number> = {}
        for (const line of merged.items) {
          byVariant[line.variant_id] =
            (byVariant[line.variant_id] ?? 0) + line.quantity
        }
        expect(byVariant[fx.variantId]).toEqual(3) // 2 (guest) + 1 (owned)
        expect(byVariant[fx.variantId2]).toEqual(1)
      })

      it("does not transfer another Customer's cart on sign-in", async () => {
        const owner = await registerCustomer(api, ctx)
        const other = await registerCustomer(api, ctx)
        const ownedCart = (
          await api.post(
            "/store/carts",
            { region_id: ctx.regionId, sales_channel_id: ctx.salesChannelId },
            { headers: authHeaders(ctx, owner.token) }
          )
        ).data.cart.id

        await expect(
          api.post(
            `/store/carts/${ownedCart}/merge`,
            {},
            { headers: authHeaders(ctx, other.token) }
          )
        ).rejects.toMatchObject({ response: { status: 403 } })
      })

      it("lists a linked Order without a placement marker with the card payload fields", async () => {
        const customer = await registerCustomer(api, ctx)

        const placed = await completeCart(api, ctx, fx, {
          email: customer.email,
          token: customer.token,
        })
        expect(placed.type).toEqual("order")
        const orderId = placed.order.id

        // A bank callback or recovery can complete the already-owned cart
        // without carrying this optional storefront marker onto the Order.
        const orderModule = getContainer().resolve(Modules.ORDER)
        await orderModule.updateOrders(orderId, {
          metadata: { placed_signed_in: false },
        })

        const list = await api.get("/store/customers/me/orders", {
          headers: authHeaders(ctx, customer.token),
        })
        expect(list.status).toEqual(200)
        const found = list.data.orders.find((o: any) => o.id === orderId)
        expect(found).toBeTruthy()
        expect(found.display_id).toBeTruthy()
        expect(found.total).toBeGreaterThan(0)
        expect(found.status).toBeTruthy()
        expect(found.items.length).toBeGreaterThan(0)
        expect(found.shipping_address?.city).toEqual("Москва")
      })

      it("does not let a Customer retrieve another Customer's Order", async () => {
        const owner = await registerCustomer(api, ctx)
        const placed = await completeCart(api, ctx, fx, {
          email: owner.email,
          token: owner.token,
        })
        const orderId = placed.order.id

        const other = await registerCustomer(api, ctx)
        await expect(
          api.get(`/store/customers/me/orders/${orderId}`, {
            headers: authHeaders(ctx, other.token),
          })
        ).rejects.toMatchObject({ response: { status: 404 } })

        // Owner can retrieve it via the Cabinet detail endpoint.
        const mine = await api.get(`/store/customers/me/orders/${orderId}`, {
          headers: authHeaders(ctx, owner.token),
        })
        expect(mine.status).toEqual(200)
        expect(mine.data.order.id).toEqual(orderId)
      })

      it("still lets a Guest retrieve a just-placed Order without auth", async () => {
        const placed = await completeCart(api, ctx, fx, {
          email: "guest-order@example.com",
        })
        const orderId = placed.order.id

        const retrieved = await api.get(`/store/orders/${orderId}`, {
          headers: ctx.headers,
        })
        expect(retrieved.status).toEqual(200)
        expect(retrieved.data.order.id).toEqual(orderId)
      })
    })
  },
})
