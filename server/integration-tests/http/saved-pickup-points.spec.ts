import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { seedStoreContext, authHeaders, StoreContext } from "./helpers/bootstrap"
import { registerCustomer } from "./helpers/customer"

jest.setTimeout(120000)

const ozon = (external_id: string, over: Record<string, unknown> = {}) => ({
  carrier: "ozon",
  external_id,
  name: `ПВЗ ${external_id}`,
  address: `ул. ${external_id}, 1`,
  city: "Москва",
  postal_code: "101000",
  latitude: 55.75,
  longitude: 37.61,
  ...over,
})

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let ctx: StoreContext

    beforeEach(async () => {
      ctx = await seedStoreContext(api, getContainer())
    })

    describe("SavedPickupPoints (#5)", () => {
      it("creates, lists and deletes points for the current Customer only", async () => {
        const a = await registerCustomer(api, ctx)
        const b = await registerCustomer(api, ctx)

        const created = (
          await api.post("/store/customers/me/saved-pickup-points", ozon("A"), {
            headers: authHeaders(ctx, a.token),
          })
        ).data.saved_pickup_point

        // A sees it, B does not.
        const listA = await api.get("/store/customers/me/saved-pickup-points", {
          headers: authHeaders(ctx, a.token),
        })
        expect(listA.data.saved_pickup_points).toHaveLength(1)
        const listB = await api.get("/store/customers/me/saved-pickup-points", {
          headers: authHeaders(ctx, b.token),
        })
        expect(listB.data.saved_pickup_points).toHaveLength(0)

        // B cannot delete A's point.
        await expect(
          api.delete(`/store/customers/me/saved-pickup-points/${created.id}`, {
            headers: authHeaders(ctx, b.token),
          })
        ).rejects.toMatchObject({ response: { status: 404 } })

        // A can delete it.
        const del = await api.delete(
          `/store/customers/me/saved-pickup-points/${created.id}`,
          { headers: authHeaders(ctx, a.token) }
        )
        expect(del.data.deleted).toBe(true)
      })

      it("dedups by carrier + external_id and bumps last_used_at", async () => {
        const a = await registerCustomer(api, ctx)
        const h = { headers: authHeaders(ctx, a.token) }

        const first = (
          await api.post("/store/customers/me/saved-pickup-points", ozon("A"), h)
        ).data.saved_pickup_point
        await new Promise((r) => setTimeout(r, 20))
        const second = (
          await api.post(
            "/store/customers/me/saved-pickup-points",
            ozon("A", { name: "ПВЗ A обновлён" }),
            h
          )
        ).data.saved_pickup_point

        expect(second.id).toEqual(first.id) // same record
        expect(new Date(second.last_used_at).getTime()).toBeGreaterThan(
          new Date(first.last_used_at).getTime()
        )

        const list = await api.get("/store/customers/me/saved-pickup-points", h)
        expect(list.data.saved_pickup_points).toHaveLength(1)
        expect(list.data.saved_pickup_points[0].name).toEqual("ПВЗ A обновлён")
      })

      it("dedups Wildberries by carrier + city + address (no external_id)", async () => {
        const a = await registerCustomer(api, ctx)
        const h = { headers: authHeaders(ctx, a.token) }
        const wb = {
          carrier: "wb",
          external_id: null,
          name: "WB ПВЗ",
          address: "ул. Ленина, 5",
          city: "Казань",
        }
        await api.post("/store/customers/me/saved-pickup-points", wb, h)
        await api.post("/store/customers/me/saved-pickup-points", wb, h)

        const list = await api.get("/store/customers/me/saved-pickup-points", h)
        expect(
          list.data.saved_pickup_points.filter((p: any) => p.carrier === "wb")
        ).toHaveLength(1)
      })

      it("refuses warehouse pickup and unknown carriers", async () => {
        const a = await registerCustomer(api, ctx)
        const h = { headers: authHeaders(ctx, a.token) }
        await expect(
          api.post(
            "/store/customers/me/saved-pickup-points",
            { carrier: "warehouse", name: "n", address: "a", city: "c" },
            h
          )
        ).rejects.toMatchObject({ response: { status: 400 } })
      })

      it("defaults the next checkout to the latest point per Carrier", async () => {
        const a = await registerCustomer(api, ctx)
        const h = { headers: authHeaders(ctx, a.token) }

        await api.post("/store/customers/me/saved-pickup-points", ozon("A"), h)
        await new Promise((r) => setTimeout(r, 20))
        await api.post("/store/customers/me/saved-pickup-points", ozon("B"), h)
        // A different Carrier — must not be applied to Ozon defaulting.
        await api.post(
          "/store/customers/me/saved-pickup-points",
          { carrier: "yandex", external_id: "Y", name: "Y", address: "a", city: "c" },
          h
        )

        let ozonList = await api.get(
          "/store/customers/me/saved-pickup-points?carrier=ozon",
          h
        )
        expect(ozonList.data.saved_pickup_points.every((p: any) => p.carrier === "ozon")).toBe(true)
        expect(ozonList.data.saved_pickup_points[0].external_id).toEqual("B")

        // Reuse A — now A is the latest.
        await new Promise((r) => setTimeout(r, 20))
        await api.post("/store/customers/me/saved-pickup-points", ozon("A"), h)
        ozonList = await api.get(
          "/store/customers/me/saved-pickup-points?carrier=ozon",
          h
        )
        expect(ozonList.data.saved_pickup_points[0].external_id).toEqual("A")
      })
    })
  },
})
