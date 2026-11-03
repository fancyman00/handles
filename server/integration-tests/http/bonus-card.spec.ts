import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { seedStoreContext, authHeaders } from "./helpers/bootstrap"
import { seedCheckout, completeCart } from "./helpers/checkout"
import { registerCustomer } from "./helpers/customer"
import { ensureLoyaltySetup } from "../../src/modules/loyalty/lib"

jest.setTimeout(180000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    async function setup() {
      const ctx = await seedStoreContext(api, getContainer())
      const fx = await seedCheckout(api, ctx)
      const batch = await api.post(
        "/admin/bonus-codes",
        { count: 3, batch: "test" },
        { headers: ctx.adminHeaders }
      )
      return { ctx, fx, codes: batch.data.codes as string[] }
    }

    async function guestCart(ctx: any, fx: any, headers = ctx.headers) {
      const cart = await api.post(
        "/store/carts",
        { region_id: ctx.regionId, sales_channel_id: ctx.salesChannelId, email: "card@example.com" },
        { headers }
      )
      const id = cart.data.cart.id
      await api.post(`/store/carts/${id}/line-items`, { variant_id: fx.variantId, quantity: 2 }, { headers })
      return id as string
    }

    async function codeRow(code: string) {
      const pg = getContainer().resolve(ContainerRegistrationKeys.PG_CONNECTION)
      return pg("bonus_code").where({ code }).first()
    }

    it("5%: applies once, burns on the order, refuses a second cart", async () => {
      const { ctx, fx, codes } = await setup()
      const code = codes[0]
      const cartId = await guestCart(ctx, fx)

      // Typed sloppily, as from a printed card.
      const typed = code.toLowerCase().replace(/-/g, " ")
      const lookup = await api.get(`/store/bonus-codes/${encodeURIComponent(typed)}`, { headers: ctx.headers })
      expect(lookup.data).toMatchObject({ code, status: "new" })

      await api.post(`/store/bonus-codes/${code}`, { bonus: "discount5", cart_id: cartId }, { headers: ctx.headers })
      const cart = await api.get(`/store/carts/${cartId}?fields=+discount_total,+original_item_total,*promotions`, {
        headers: ctx.headers,
      })
      expect(cart.data.cart.promotions.map((p: any) => p.code)).toContain(code)
      expect(cart.data.cart.discount_total).toBeCloseTo(cart.data.cart.original_item_total * 0.05, 0)

      const done = await completeCart(api, ctx, fx, { email: "card@example.com", cartId })
      expect(done.type).toBe("order")
      expect(await codeRow(code)).toMatchObject({ status: "used", bonus: "discount5", order_id: done.order.id })

      const second = await guestCart(ctx, fx)
      const again = await api
        .post(`/store/bonus-codes/${code}`, { bonus: "discount5", cart_id: second }, { headers: ctx.headers })
        .catch((e: any) => e.response)
      expect(again.status).toBe(409)
    })

    it("free delivery: travels to the order metadata and switching back clears it", async () => {
      const { ctx, fx, codes } = await setup()
      const code = codes[1]
      const cartId = await guestCart(ctx, fx)

      await api.post(`/store/bonus-codes/${code}`, { bonus: "discount5", cart_id: cartId }, { headers: ctx.headers })
      await api.post(`/store/bonus-codes/${code}`, { bonus: "free_delivery", cart_id: cartId }, { headers: ctx.headers })
      const cart = await api.get(`/store/carts/${cartId}?fields=metadata,+discount_total,*promotions`, {
        headers: ctx.headers,
      })
      expect(cart.data.cart.metadata?.bonus_free_delivery_code).toBe(code)
      expect(cart.data.cart.promotions.map((p: any) => p.code)).not.toContain(code)

      const done = await completeCart(api, ctx, fx, { email: "card@example.com", cartId })
      expect(done.type).toBe("order")
      const query = getContainer().resolve(ContainerRegistrationKeys.QUERY)
      const { data: orders } = await query.graph({
        entity: "order",
        fields: ["metadata"],
        filters: { id: done.order.id },
      })
      expect((orders[0] as any).metadata?.bonus_free_delivery_code).toBe(code)
      expect(await codeRow(code)).toMatchObject({ status: "used", bonus: "free_delivery" })
    })

    it("3% privilege: needs a sign-in, then holds without any paid orders", async () => {
      const { ctx, fx, codes } = await setup()
      await ensureLoyaltySetup(getContainer())
      const code = codes[2]

      const anon = await api
        .post(`/store/bonus-codes/${code}`, { bonus: "privilege3" }, { headers: ctx.headers })
        .catch((e: any) => e.response)
      expect(anon.status).toBe(401)

      const customer = await registerCustomer(api, ctx)
      const headers = authHeaders(ctx, customer.token)
      const cartId = await guestCart(ctx, fx, headers)
      await api.post(`/store/bonus-codes/${code}`, { bonus: "privilege3", cart_id: cartId }, { headers })

      const loyalty = await api.get("/store/customers/me/loyalty", { headers })
      expect(loyalty.data.loyalty).toMatchObject({ spent: 0, percent: 3, next: { percent: 5 } })
      const cart = await api.get(`/store/carts/${cartId}?fields=*promotions`, { headers })
      expect(cart.data.cart.promotions.map((p: any) => p.code)).toContain("LOYALTY-3")
      expect(await codeRow(code)).toMatchObject({ status: "used", bonus: "privilege3" })
    })
  },
})
