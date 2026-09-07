import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { seedStoreContext, authHeaders, StoreContext } from "./helpers/bootstrap"
import { seedCheckout, completeCart, CheckoutFixtures } from "./helpers/checkout"
import { registerCustomer, loginCustomer, uniqueEmail } from "./helpers/customer"

jest.setTimeout(180000)

/** Encode a provider code the way the CI test Auth provider expects. */
function code(sub: string, email: string | null) {
  return Buffer.from(JSON.stringify({ sub, email })).toString("base64url")
}

async function yandexSignIn(api: any, ctx: StoreContext, sub: string, email: string | null) {
  const res = await api.post(
    "/store/auth/yandex/callback",
    { code: code(sub, email) },
    { headers: ctx.headers }
  )
  return res.data as { token: string; customer_id: string; cabinet_open: boolean }
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let ctx: StoreContext
    let fx: CheckoutFixtures

    beforeEach(async () => {
      ctx = await seedStoreContext(api, getContainer())
      fx = await seedCheckout(api, ctx)
    })

    describe("Yandex sign-in (#6)", () => {
      it("signs in OAuth-only and reaches the Cabinet with a Verified email", async () => {
        const email = uniqueEmail("yandex")
        const result = await yandexSignIn(api, ctx, "ya-1", email)
        expect(typeof result.token).toEqual("string")
        expect(result.cabinet_open).toBe(true)

        const me = await api.get("/store/customers/me?fields=id,email,metadata", {
          headers: authHeaders(ctx, result.token),
        })
        expect(me.data.customer.email).toEqual(email)
        expect(me.data.customer.metadata?.email_verified).toBe(true)
      })

      it("treats the Yandex email as Verified and attaches Guest Orders", async () => {
        const email = uniqueEmail("yaorders")
        const guest = await completeCart(api, ctx, fx, { email })

        const result = await yandexSignIn(api, ctx, "ya-2", email)
        const orders = await api.get("/store/customers/me/orders", {
          headers: authHeaders(ctx, result.token),
        })
        expect(orders.data.orders.map((o: any) => o.id)).toContain(guest.order.id)
      })

      it("returns the same Customer for a repeat Yandex sign-in", async () => {
        const email = uniqueEmail("yarepeat")
        const first = await yandexSignIn(api, ctx, "ya-3", email)
        const second = await yandexSignIn(api, ctx, "ya-3", email)
        expect(second.customer_id).toEqual(first.customer_id)
      })

      it("binds Yandex to the current Customer and blocks a cross-owner bind", async () => {
        const a = await registerCustomer(api, ctx)
        const b = await registerCustomer(api, ctx)

        // A binds a Yandex identity.
        const bindA = await api.post(
          "/store/customers/me/sign-in-methods/yandex",
          { code: code("ya-shared", uniqueEmail("bind")) },
          { headers: authHeaders(ctx, a.token) }
        )
        expect(bindA.data.ok).toBe(true)

        // B cannot bind the same Yandex identity.
        await expect(
          api.post(
            "/store/customers/me/sign-in-methods/yandex",
            { code: code("ya-shared", uniqueEmail("bind")) },
            { headers: authHeaders(ctx, b.token) }
          )
        ).rejects.toMatchObject({ response: { status: 409 } })

        const methods = await api.get(
          "/store/customers/me/sign-in-methods",
          { headers: authHeaders(ctx, a.token) }
        )
        expect(methods.data.methods.yandex).toBe(true)
        expect(methods.data.methods.password).toBe(true)
      })

      it("refuses to unbind the only method, allows it when another remains", async () => {
        // OAuth-only Customer: unbind must be refused.
        const only = await yandexSignIn(api, ctx, "ya-only", uniqueEmail("only"))
        await expect(
          api.delete("/store/customers/me/sign-in-methods/yandex", {
            headers: authHeaders(ctx, only.token),
          })
        ).rejects.toMatchObject({ response: { status: 400 } })

        // With a password too, unbind is allowed.
        const withPwd = await registerCustomer(api, ctx)
        await api.post(
          "/store/customers/me/sign-in-methods/yandex",
          { code: code("ya-extra", uniqueEmail("extra")) },
          { headers: authHeaders(ctx, withPwd.token) }
        )
        const del = await api.delete(
          "/store/customers/me/sign-in-methods/yandex",
          { headers: authHeaders(ctx, withPwd.token) }
        )
        expect(del.data.ok).toBe(true)
      })

      it("lets an OAuth-only Customer set a password", async () => {
        const email = uniqueEmail("yaset")
        const signin = await yandexSignIn(api, ctx, "ya-set", email)

        await api.post(
          "/store/customers/me/set-password",
          { password: "brandnewpass1" },
          { headers: authHeaders(ctx, signin.token) }
        )

        const token = await loginCustomer(api, email, "brandnewpass1")
        expect(typeof token).toEqual("string")
      })

      it("verified Yandex beats an unverified password registrant", async () => {
        const email = uniqueEmail("burn")
        const registrant = await registerCustomer(api, ctx, {
          email,
          password: "willburn123",
        })

        // Registrant places a signed-in Order.
        const own = await completeCart(api, ctx, fx, {
          email,
          token: registrant.token,
        })

        // A Guest Order also exists on that email.
        const guest = await completeCart(api, ctx, fx, { email })

        // Verified Yandex sign-in for the same inbox.
        const yandex = await yandexSignIn(api, ctx, "ya-burn", email)
        expect(yandex.customer_id).not.toEqual(registrant.customerId)

        // The verified Customer gets the Guest Order but not the registrant's own.
        const yandexOrders = (
          await api.get("/store/customers/me/orders", {
            headers: authHeaders(ctx, yandex.token),
          })
        ).data.orders.map((o: any) => o.id)
        expect(yandexOrders).toContain(guest.order.id)
        expect(yandexOrders).not.toContain(own.order.id)

        // The registrant keeps their own signed-in Order.
        const registrantOrders = (
          await api.get("/store/customers/me/orders", {
            headers: authHeaders(ctx, registrant.token),
          })
        ).data.orders.map((o: any) => o.id)
        expect(registrantOrders).toContain(own.order.id)

        // The burned password no longer works.
        await expect(
          loginCustomer(api, email, "willburn123")
        ).rejects.toBeDefined()
      })
    })
  },
})
