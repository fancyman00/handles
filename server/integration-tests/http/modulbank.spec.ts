import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { seedStoreContext, StoreContext } from "./helpers/bootstrap"
import { seedCheckout, CheckoutFixtures } from "./helpers/checkout"
import { modulbankSignature } from "../../src/modules/modulbank-payment/signature"

jest.setTimeout(120000)

const PROVIDER = "pp_modulbank_modulbank"

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let ctx: StoreContext
    let fx: CheckoutFixtures

    beforeEach(async () => {
      ctx = await seedStoreContext(api, getContainer())
      fx = await seedCheckout(api, ctx)
      await api.post(
        `/admin/regions/${ctx.regionId}`,
        { payment_providers: ["pp_system_default", PROVIDER] },
        { headers: ctx.adminHeaders }
      )
    })

    async function cartReadyToPay(email = "buyer@example.com") {
      const cartId = (
        await api.post(
          "/store/carts",
          { region_id: ctx.regionId, sales_channel_id: ctx.salesChannelId, email },
          { headers: ctx.headers }
        )
      ).data.cart.id
      await api.post(
        `/store/carts/${cartId}/line-items`,
        { variant_id: fx.variantId, quantity: 2 },
        { headers: ctx.headers }
      )
      await api.post(
        `/store/carts/${cartId}/line-items`,
        { variant_id: fx.variantId2, quantity: 1 },
        { headers: ctx.headers }
      )
      await api.post(
        `/store/carts/${cartId}`,
        {
          shipping_address: {
            first_name: "Guest",
            last_name: "Buyer",
            address_1: "ул. Тестовая, 1",
            city: "Москва",
            country_code: "ru",
            postal_code: "101000",
            phone: "+79990000000",
          },
        },
        { headers: ctx.headers }
      )
      await api.post(
        `/store/carts/${cartId}/shipping-methods`,
        { option_id: fx.shippingOptionId },
        { headers: ctx.headers }
      )
      return cartId as string
    }

    it("builds a signed bank form whose receipt mirrors the cart", async () => {
      const cartId = await cartReadyToPay()
      const { data } = await api.post(
        `/store/carts/${cartId}/modulbank-payment`,
        {},
        { headers: ctx.headers }
      )

      expect(data.payment_url).toEqual("https://pay.modulbank.ru/pay")
      const fields = data.form_fields
      expect(fields.merchant).toEqual("test-merchant")
      expect(fields.testing).toEqual("1")
      expect(fields.amount).toEqual("13000.00")
      expect(fields.order_id).toEqual(data.payment_session_id)
      expect(fields.callback_url).toEqual("http://localhost:9000/hooks/modulbank")
      expect(fields.success_url).toContain(`cart_id=${cartId}`)
      expect(fields.success_url).toContain("modulbank_return=success")
      expect(fields.receipt_contact).toEqual("buyer@example.com")
      expect(fields.client_phone).toEqual("+79990000000")

      const receipt = JSON.parse(fields.receipt_items)
      expect(receipt).toHaveLength(2)
      expect(receipt[0]).toMatchObject({ quantity: 2, price: 5000, sno: "usn_income", vat: "none" })
      expect(receipt[1]).toMatchObject({ quantity: 1, price: 3000, payment_object: "commodity" })

      const { signature, ...rest } = fields
      expect(signature).toEqual(modulbankSignature("test-secret", rest))
    })

    it("turns the cart into an Order once the bank's COMPLETE callback lands", async () => {
      const cartId = await cartReadyToPay()
      const { data } = await api.post(
        `/store/carts/${cartId}/modulbank-payment`,
        {},
        { headers: ctx.headers }
      )
      const sessionId = data.payment_session_id as string

      const callback: Record<string, string> = {
        merchant: "test-merchant",
        testing: "1",
        order_id: sessionId,
        transaction_id: "tx-123",
        amount: "13000.00",
        currency: "RUB",
        state: "COMPLETE",
        pan_mask: "411111******1111",
      }
      callback.signature = modulbankSignature("test-secret", callback)

      const hook = await api.post(
        "/hooks/modulbank",
        new URLSearchParams(callback).toString(),
        { headers: { "content-type": "application/x-www-form-urlencoded" } }
      )
      expect(hook.status).toEqual(200)
      expect(hook.data).toEqual(`OK${sessionId}`)

      // What the storefront does on return from the bank page.
      const completed = await api.post(`/store/carts/${cartId}/complete`, {}, { headers: ctx.headers })
      expect(completed.data.type).toEqual("order")
      expect(completed.data.order.email).toEqual("buyer@example.com")

      const paymentModule = getContainer().resolve("payment")
      const session = await paymentModule.retrievePaymentSession(sessionId, {
        select: ["id", "status", "data"],
        relations: ["payment"],
      })
      // Medusa keeps the session "authorized" and records the capture on the Payment.
      expect(session.status).toEqual("authorized")
      expect(session.data.modulbank_transaction_id).toEqual("tx-123")
      expect(session.payment?.captured_at).toBeTruthy()
    })

    it("refuses a callback with a wrong signature or from a live shop", async () => {
      const cartId = await cartReadyToPay()
      const { data } = await api.post(
        `/store/carts/${cartId}/modulbank-payment`,
        {},
        { headers: ctx.headers }
      )
      const body: Record<string, string> = {
        merchant: "test-merchant",
        testing: "0",
        order_id: data.payment_session_id,
        amount: "13000.00",
        currency: "RUB",
        state: "COMPLETE",
      }
      body.signature = modulbankSignature("test-secret", body)
      const live = await api
        .post("/hooks/modulbank", new URLSearchParams(body).toString(), {
          headers: { "content-type": "application/x-www-form-urlencoded" },
        })
        .catch((error: any) => error.response)
      expect(live.status).toEqual(400)

      body.testing = "1"
      body.signature = "0".repeat(40)
      const forged = await api
        .post("/hooks/modulbank", new URLSearchParams(body).toString(), {
          headers: { "content-type": "application/x-www-form-urlencoded" },
        })
        .catch((error: any) => error.response)
      expect(forged.status).toEqual(400)

      // Nothing was authorized: the cart cannot be completed.
      const attempt = await api
        .post(`/store/carts/${cartId}/complete`, {}, { headers: ctx.headers })
        .catch((error: any) => error.response)
      expect(attempt.data.type ?? "cart").not.toEqual("order")
    })

    it("does not authorize a COMPLETE callback whose amount differs from the session", async () => {
      const cartId = await cartReadyToPay()
      const { data } = await api.post(
        `/store/carts/${cartId}/modulbank-payment`,
        {},
        { headers: ctx.headers }
      )
      const body: Record<string, string> = {
        merchant: "test-merchant",
        testing: "1",
        order_id: data.payment_session_id,
        transaction_id: "tx-short",
        amount: "1.00",
        currency: "RUB",
        state: "COMPLETE",
      }
      body.signature = modulbankSignature("test-secret", body)
      const hook = await api.post("/hooks/modulbank", new URLSearchParams(body).toString(), {
        headers: { "content-type": "application/x-www-form-urlencoded" },
      })
      expect(hook.data).toEqual("ERROR: amount")

      const attempt = await api
        .post(`/store/carts/${cartId}/complete`, {}, { headers: ctx.headers })
        .catch((error: any) => error.response)
      expect(attempt.data.type ?? "cart").not.toEqual("order")
    })
  },
})
