import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { seedStoreContext } from "./helpers/bootstrap"
import { seedCheckout, completeCart } from "./helpers/checkout"
import { resultSignature } from "../../src/modules/robokassa-payment/signature"

jest.setTimeout(180000)

const PROVIDER = "pp_robokassa_robokassa"

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    it("pays a manager-payment Order later on Robokassa and marks it paid", async () => {
      const ctx = await seedStoreContext(api, getContainer())
      const fx = await seedCheckout(api, ctx)
      await api.post(
        `/admin/regions/${ctx.regionId}`,
        { payment_providers: ["pp_system_default", PROVIDER] },
        { headers: ctx.adminHeaders }
      )
      // Placed without paying, like "оплата через менеджера".
      const placed = await completeCart(api, ctx, fx, { email: "later@example.com", quantity: 3 })
      expect(placed.type).toBe("order")
      const orderId = placed.order.id

      const before = await api.get(`/store/orders/${orderId}/robokassa-payment`, { headers: ctx.headers })
      expect(before.data.order).toMatchObject({ paid: false, payable: true })

      const started = await api.post(`/store/orders/${orderId}/robokassa-payment`, {}, { headers: ctx.headers })
      const fields = started.data.form_fields as Record<string, string>
      expect(Number(fields.OutSum)).toBeCloseTo(before.data.order.total, 2)
      expect(fields.Description).toMatch(/^Оплата заказа №\d+$/)
      expect(decodeURIComponent(fields.SuccessUrl2)).toContain(`/order/${orderId}`)

      // A second click reuses the open collection instead of stacking new ones.
      const again = await api.post(`/store/orders/${orderId}/robokassa-payment`, {}, { headers: ctx.headers })
      const callbackFields = again.data.form_fields as Record<string, string>

      const callback: Record<string, string> = {
        OutSum: callbackFields.OutSum,
        InvId: callbackFields.InvId,
        Shp_session: again.data.payment_session_id,
      }
      callback.SignatureValue = resultSignature("md5", "test-password-2", callback)
      const hook = await api.post("/hooks/robokassa", new URLSearchParams(callback).toString(), {
        headers: { "content-type": "application/x-www-form-urlencoded" },
      })
      expect(hook.data).toBe(`OK${callbackFields.InvId}`)

      const after = await api.get(`/store/orders/${orderId}/robokassa-payment`, { headers: ctx.headers })
      expect(after.data.order).toMatchObject({ paid: true, payable: false })

      const query = getContainer().resolve(ContainerRegistrationKeys.QUERY)
      const { data } = await query.graph({
        entity: "order",
        fields: ["payment_collections.status", "payment_collections.payments.provider_id", "payment_collections.payments.captured_at"],
        filters: { id: orderId },
      })
      const collections = (data[0] as any).payment_collections
      const paid = collections.filter((c: any) => c.status === "completed")
      expect(paid).toHaveLength(1)
      expect(paid[0].payments[0]).toMatchObject({ provider_id: PROVIDER })
      expect(paid[0].payments[0].captured_at).toBeTruthy()

      // Repeated callback (Robokassa retries) is answered OK and changes nothing.
      const repeat = await api.post("/hooks/robokassa", new URLSearchParams(callback).toString(), {
        headers: { "content-type": "application/x-www-form-urlencoded" },
      })
      expect(repeat.data).toBe(`OK${callbackFields.InvId}`)

      const refused = await api
        .post(`/store/orders/${orderId}/robokassa-payment`, {}, { headers: ctx.headers })
        .catch((e: any) => e.response)
      expect(refused.status).toBe(400)
    })
  },
})
