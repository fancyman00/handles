import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { seedStoreContext, StoreContext } from "./helpers/bootstrap"
import { seedCheckout, CheckoutFixtures } from "./helpers/checkout"
import { paymentSignature, resultSignature } from "../../src/modules/robokassa-payment/signature"
import {
  buildOrderEmailPayload,
  ORDER_EMAIL_FIELDS,
} from "../../src/subscribers/order-placed"
import { renderTemplate } from "../../src/modules/smtp-notification/templates"

jest.setTimeout(120000)

const PROVIDER = "pp_robokassa_robokassa"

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

    async function startPayment(cartId: string) {
      return (
        await api.post(
          `/store/carts/${cartId}/robokassa-payment`,
          {},
          { headers: ctx.headers }
        )
      ).data
    }

    it("builds a signed Robokassa form whose receipt mirrors the cart", async () => {
      const cartId = await cartReadyToPay()
      const data = await startPayment(cartId)
      const fields = data.form_fields as Record<string, string>

      expect(data.payment_url).toEqual("https://auth.robokassa.ru/Merchant/Index.aspx")
      expect(fields.MerchantLogin).toEqual("test-merchant")
      expect(fields.IsTest).toEqual("1")
      expect(fields.OutSum).toEqual("13000.00")
      expect(fields.InvId).toMatch(/^\d+$/)
      expect(fields.Shp_session).toEqual(data.payment_session_id)
      const successUrl = decodeURIComponent(fields.SuccessUrl2)
      expect(successUrl).toContain(`cart_id=${cartId}`)
      expect(successUrl).toContain("robokassa_return=success")

      const receipt = JSON.parse(decodeURIComponent(fields.Receipt))
      expect(receipt.sno).toEqual("usn_income")
      expect(receipt.items).toHaveLength(2)
      expect(receipt.items[0]).toMatchObject({ quantity: 2, sum: 5000, tax: "none" })
      expect(receipt.items[1]).toMatchObject({ quantity: 1, sum: 3000, payment_object: "commodity" })

      expect(fields.SignatureValue).toEqual(
        paymentSignature(
          "md5",
          fields.MerchantLogin,
          fields.OutSum,
          fields.InvId,
          [fields.Receipt, fields.SuccessUrl2, "GET", fields.FailUrl2, "GET"],
          "test-password-1",
          fields
        )
      )
    })

    it("turns the cart into an Order once ResultURL reports payment", async () => {
      const cartId = await cartReadyToPay()
      const data = await startPayment(cartId)
      const fields = data.form_fields as Record<string, string>
      const callback: Record<string, string> = {
        OutSum: fields.OutSum,
        InvId: fields.InvId,
        Shp_session: data.payment_session_id,
      }
      callback.SignatureValue = resultSignature("md5", "test-password-2", callback)

      const hook = await api.post("/hooks/robokassa", new URLSearchParams(callback).toString(), {
        headers: { "content-type": "application/x-www-form-urlencoded" },
      })
      expect(hook.status).toEqual(200)
      expect(hook.data).toEqual(`OK${fields.InvId}`)

      const completed = await api.post(`/store/carts/${cartId}/complete`, {}, { headers: ctx.headers })
      expect(completed.data.type).toEqual("order")
      expect(completed.data.order.email).toEqual("buyer@example.com")

      const query = getContainer().resolve("query")
      const { data: emailOrders } = await query.graph({
        entity: "order",
        fields: ORDER_EMAIL_FIELDS,
        filters: { id: completed.data.order.id },
      })
      const emailPayload = buildOrderEmailPayload(
        emailOrders[0],
        "https://shop.example.com"
      )
      const rendered = renderTemplate("order-confirmation", emailPayload)
      expect(emailPayload.total).toEqual(13000)
      expect(emailPayload.lines.map((line) => line.total).sort((a, b) => a - b)).toEqual([
        3000,
        10000,
      ])
      expect(rendered.text).toContain("Итого: 13 000 ₽")

      const paymentModule = getContainer().resolve("payment")
      const session = await paymentModule.retrievePaymentSession(data.payment_session_id, {
        select: ["id", "status", "data"],
        relations: ["payment"],
      })
      expect(session.status).toEqual("authorized")
      expect(session.data.robokassa_state).toEqual("COMPLETE")
      expect(session.payment?.captured_at).toBeTruthy()
    })

    it("rejects a forged signature or a mismatched amount", async () => {
      const cartId = await cartReadyToPay()
      const data = await startPayment(cartId)
      const fields = data.form_fields as Record<string, string>
      const forged = await api
        .post(
          "/hooks/robokassa",
          new URLSearchParams({
            OutSum: fields.OutSum,
            InvId: fields.InvId,
            Shp_session: data.payment_session_id,
            SignatureValue: "0".repeat(32),
          }).toString(),
          { headers: { "content-type": "application/x-www-form-urlencoded" } }
        )
        .catch((error: any) => error.response)
      expect(forged.status).toEqual(400)

      const wrongAmount: Record<string, string> = {
        OutSum: "1.00",
        InvId: fields.InvId,
        Shp_session: data.payment_session_id,
      }
      wrongAmount.SignatureValue = resultSignature("md5", "test-password-2", wrongAmount)
      const mismatch = await api
        .post("/hooks/robokassa", new URLSearchParams(wrongAmount).toString(), {
          headers: { "content-type": "application/x-www-form-urlencoded" },
        })
        .catch((error: any) => error.response)
      expect(mismatch.status).toEqual(400)
    })
  },
})
