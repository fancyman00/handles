import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { seedStoreContext, authHeaders, StoreContext } from "./helpers/bootstrap"
import { seedCheckout, completeCart, CheckoutFixtures } from "./helpers/checkout"
import { registerCustomer, uniqueEmail } from "./helpers/customer"

jest.setTimeout(180000)

function code(sub: string, email: string | null) {
  return Buffer.from(JSON.stringify({ sub, email })).toString("base64url")
}

async function vkSignIn(api: any, ctx: StoreContext, sub: string, email: string | null) {
  const res = await api.post(
    "/store/auth/vk/callback",
    { code: code(sub, email) },
    { headers: ctx.headers }
  )
  return res.data as { token: string; customer_id: string; cabinet_open: boolean }
}

function tokenFromLink(link: string) {
  return new URL(link).searchParams.get("token") as string
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let ctx: StoreContext
    let fx: CheckoutFixtures

    beforeEach(async () => {
      ctx = await seedStoreContext(api, getContainer())
      fx = await seedCheckout(api, ctx)
    })

    describe("VK sign-in with the no-email gate (#7)", () => {
      it("opens the Cabinet and attaches Guest Orders when VK returns an email", async () => {
        const email = uniqueEmail("vk")
        const guest = await completeCart(api, ctx, fx, { email })

        const result = await vkSignIn(api, ctx, "vk-1", email)
        expect(result.cabinet_open).toBe(true)

        const orders = await api.get("/store/customers/me/orders", {
          headers: authHeaders(ctx, result.token),
        })
        expect(orders.data.orders.map((o: any) => o.id)).toContain(guest.order.id)
      })

      it("keeps the Cabinet and SavedPickupPoints closed until an email is supplied and verified", async () => {
        const result = await vkSignIn(api, ctx, "vk-noemail", null)
        expect(result.cabinet_open).toBe(false)

        // SavedPickupPoints are blocked without an email.
        await expect(
          api.get("/store/customers/me/saved-pickup-points", {
            headers: authHeaders(ctx, result.token),
          })
        ).rejects.toMatchObject({ response: { status: 403 } })

        // Guest checkout still works meanwhile.
        const guestOrder = await completeCart(api, ctx, fx, {
          email: uniqueEmail("vkguest"),
        })
        expect(guestOrder.type).toEqual("order")

        // Supply an email; it stays pending until confirmed.
        const newEmail = uniqueEmail("vksupplied")
        const change = await api.post(
          "/store/customers/me/email-change",
          { email: newEmail },
          { headers: authHeaders(ctx, result.token) }
        )
        expect(change.data.pending).toBe(true)

        // Still no email → still blocked.
        await expect(
          api.get("/store/customers/me/saved-pickup-points", {
            headers: authHeaders(ctx, result.token),
          })
        ).rejects.toMatchObject({ response: { status: 403 } })

        // Confirm the inbox.
        await api.post(
          "/store/verify-email",
          { token: tokenFromLink(change.data.dev_link) },
          { headers: ctx.headers }
        )

        // Now the Cabinet is usable and SavedPickupPoints work.
        const me = await api.get("/store/customers/me?fields=id,email", {
          headers: authHeaders(ctx, result.token),
        })
        expect(me.data.customer.email).toEqual(newEmail)

        const points = await api.get(
          "/store/customers/me/saved-pickup-points",
          { headers: authHeaders(ctx, result.token) }
        )
        expect(points.status).toEqual(200)
      })

      it("binds VK to the current Customer and blocks a cross-owner bind", async () => {
        const a = await registerCustomer(api, ctx)
        const b = await registerCustomer(api, ctx)

        const bindA = await api.post(
          "/store/customers/me/sign-in-methods/vk",
          { code: code("vk-shared", uniqueEmail("vkbind")) },
          { headers: authHeaders(ctx, a.token) }
        )
        expect(bindA.data.ok).toBe(true)

        await expect(
          api.post(
            "/store/customers/me/sign-in-methods/vk",
            { code: code("vk-shared", uniqueEmail("vkbind")) },
            { headers: authHeaders(ctx, b.token) }
          )
        ).rejects.toMatchObject({ response: { status: 409 } })
      })

      it("follows the last-method unbind rule", async () => {
        const only = await vkSignIn(api, ctx, "vk-only", uniqueEmail("vkonly"))
        await expect(
          api.delete("/store/customers/me/sign-in-methods/vk", {
            headers: authHeaders(ctx, only.token),
          })
        ).rejects.toMatchObject({ response: { status: 400 } })
      })
    })
  },
})
