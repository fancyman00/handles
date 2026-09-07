import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"
import { seedStoreContext, authHeaders, StoreContext } from "./helpers/bootstrap"
import { seedCheckout, completeCart, CheckoutFixtures } from "./helpers/checkout"
import { registerCustomer, loginCustomer, uniqueEmail } from "./helpers/customer"

jest.setTimeout(180000)

function tokenFromLink(link: string): string {
  return new URL(link).searchParams.get("token") as string
}

async function sendVerification(api: any, ctx: StoreContext, token: string) {
  const res = await api.post(
    "/store/customers/me/verification/send",
    {},
    { headers: authHeaders(ctx, token) }
  )
  return res.data
}

async function listOrderIds(api: any, ctx: StoreContext, token: string) {
  const res = await api.get("/store/customers/me/orders", {
    headers: authHeaders(ctx, token),
  })
  return res.data.orders.map((o: any) => o.id)
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let ctx: StoreContext
    let fx: CheckoutFixtures

    beforeEach(async () => {
      ctx = await seedStoreContext(api, getContainer())
      fx = await seedCheckout(api, ctx)
    })

    describe("Verified email attaches Guest Orders (#4)", () => {
      it("keeps Guest Orders out until the email is Verified, then attaches them", async () => {
        const email = uniqueEmail("verify")
        const customer = await registerCustomer(api, ctx, { email })

        // A Guest Order placed with the same address, before verification.
        const guest = await completeCart(api, ctx, fx, { email })
        const guestOrderId = guest.order.id

        // Before verification: the Cabinet list must not contain the Guest Order.
        const before = await listOrderIds(api, ctx, customer.token)
        expect(before).not.toContain(guestOrderId)

        // Confirm the inbox using the token from the (resendable) letter.
        const sent = await sendVerification(api, ctx, customer.token)
        expect(sent.sent).toBe(true)
        const token = tokenFromLink(sent.dev_link)

        const confirm = await api.post(
          "/store/verify-email",
          { token },
          { headers: ctx.headers }
        )
        expect(confirm.status).toEqual(200)
        expect(confirm.data.verified).toBe(true)

        // After verification: the Guest Order is attached.
        const after = await listOrderIds(api, ctx, customer.token)
        expect(after).toContain(guestOrderId)

        // metadata reflects the Verified email.
        const me = await api.get("/store/customers/me?fields=id,metadata", {
          headers: authHeaders(ctx, customer.token),
        })
        expect(me.data.customer.metadata?.email_verified).toBe(true)
      })

      it("refuses a consumed token the second time", async () => {
        const customer = await registerCustomer(api, ctx)
        const sent = await sendVerification(api, ctx, customer.token)
        const token = tokenFromLink(sent.dev_link)

        await api.post("/store/verify-email", { token }, { headers: ctx.headers })
        await expect(
          api.post("/store/verify-email", { token }, { headers: ctx.headers })
        ).rejects.toMatchObject({ response: { status: 400 } })
      })

      it("changes email only after the new address is Verified", async () => {
        const customer = await registerCustomer(api, ctx)
        const newEmail = uniqueEmail("changed")

        // A Guest Order sitting on the NEW address.
        const guest = await completeCart(api, ctx, fx, { email: newEmail })

        const change = await api.post(
          "/store/customers/me/email-change",
          { email: newEmail },
          { headers: authHeaders(ctx, customer.token) }
        )
        expect(change.data.pending).toBe(true)

        // Still the old email until confirmed.
        const midway = await api.get("/store/customers/me?fields=id,email", {
          headers: authHeaders(ctx, customer.token),
        })
        expect(midway.data.customer.email).toEqual(customer.email)

        const confirm = await api.post(
          "/store/verify-email",
          { token: tokenFromLink(change.data.dev_link) },
          { headers: ctx.headers }
        )
        expect(confirm.status).toEqual(200)

        const after = await api.get("/store/customers/me?fields=id,email", {
          headers: authHeaders(ctx, customer.token),
        })
        expect(after.data.customer.email).toEqual(newEmail)

        // The Guest Order for the new address is now attached.
        const orders = await listOrderIds(api, ctx, customer.token)
        expect(orders).toContain(guest.order.id)
      })

      it("refuses an email change to an address owned by another account", async () => {
        const other = await registerCustomer(api, ctx)
        const customer = await registerCustomer(api, ctx)

        await expect(
          api.post(
            "/store/customers/me/email-change",
            { email: other.email },
            { headers: authHeaders(ctx, customer.token) }
          )
        ).rejects.toMatchObject({ response: { status: 409 } })
      })
    })

    describe("Password reset and change (#4)", () => {
      it("resets a forgotten password via the emitted token", async () => {
        const email = uniqueEmail("reset")
        await registerCustomer(api, ctx, { email, password: "oldpassword1" })

        // Capture the reset token the framework emits.
        const eventBus: any = getContainer().resolve(Modules.EVENT_BUS)
        let resetToken: string | undefined
        eventBus.subscribe("auth.password_reset", async (data: any) => {
          const payload = data?.data ?? data
          if (payload?.entity_id === email) resetToken = payload.token
        })

        await api.post("/auth/customer/emailpass/reset-password", {
          identifier: email,
        })

        for (let i = 0; i < 40 && !resetToken; i++) {
          await new Promise((r) => setTimeout(r, 100))
        }
        expect(typeof resetToken).toEqual("string")

        await api.post(
          "/auth/customer/emailpass/update",
          { password: "newpassword2" },
          { headers: { authorization: `Bearer ${resetToken}` } }
        )

        // New password works; old one is refused.
        const token = await loginCustomer(api, email, "newpassword2")
        expect(typeof token).toEqual("string")
        await expect(
          loginCustomer(api, email, "oldpassword1")
        ).rejects.toBeDefined()
      })

      it("changes the password while signed in", async () => {
        const customer = await registerCustomer(api, ctx, {
          password: "firstpass1",
        })

        await api.post(
          "/store/customers/me/set-password",
          { password: "secondpass2" },
          { headers: authHeaders(ctx, customer.token) }
        )

        const token = await loginCustomer(api, customer.email, "secondpass2")
        expect(typeof token).toEqual("string")
      })
    })
  },
})
