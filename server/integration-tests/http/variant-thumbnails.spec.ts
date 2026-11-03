import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { seedStoreContext } from "./helpers/bootstrap"
import { seedCheckout, completeCart } from "./helpers/checkout"
import { syncVariantThumbnails } from "../../src/modules/handles-catalog/variant-thumbnails"
import { finishSwatchUrl } from "../../src/modules/handles-catalog/finish-swatch"

jest.setTimeout(180000)

const COVER = "https://admin.example/static/uploads/cover-black.jpg"
const BRUSHED = "https://admin.example/static/uploads/brushed.jpg"

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    it("shows the ordered finish's photo on order lines, old open orders included", async () => {
      const ctx = await seedStoreContext(api, getContainer())
      const fx = await seedCheckout(api, ctx)

      // The product cover is the black handle; the variant sold is brushed chrome.
      await api.post(
        `/admin/products/${fx.productId}`,
        {
          thumbnail: COVER,
          images: [{ url: COVER }, { url: BRUSHED }],
          metadata: {
            handles_photo_finishes: JSON.stringify({
              "cover-black.jpg": "black",
              "brushed.jpg": "brushed-silver",
            }),
          },
        },
        { headers: ctx.adminHeaders }
      )
      await api.post(
        `/admin/products/${fx.productId}/variants/${fx.variantId}`,
        { metadata: { handles_finish: "brushed-silver", handles_size_mm: "196" } },
        { headers: ctx.adminHeaders }
      )

      // An order placed before the fix carries the cover photo.
      const before = await completeCart(api, ctx, fx, { email: "photo@example.com" })
      const query = getContainer().resolve(ContainerRegistrationKeys.QUERY)
      const lineThumb = async (orderId: string) => {
        const { data } = await query.graph({
          entity: "order",
          fields: ["items.thumbnail"],
          filters: { id: orderId },
        })
        return (data[0] as any).items[0].thumbnail
      }
      expect(await lineThumb(before.order.id)).toBe(COVER)

      const result = await syncVariantThumbnails(getContainer())
      expect(result.variants).toBeGreaterThanOrEqual(1)
      expect(await lineThumb(before.order.id)).toBe(BRUSHED)

      // New orders get the finish photo straight away; a rerun changes nothing.
      const after = await completeCart(api, ctx, fx, { email: "photo@example.com" })
      expect(await lineThumb(after.order.id)).toBe(BRUSHED)
      expect(await syncVariantThumbnails(getContainer())).toEqual({ variants: 0, orderLines: 0 })

      // Without a chrome photo the line shows a chrome swatch, not the black cover.
      await api.post(
        `/admin/products/${fx.productId}`,
        { metadata: { handles_photo_finishes: JSON.stringify({ "cover-black.jpg": "black" }) } },
        { headers: ctx.adminHeaders }
      )
      await syncVariantThumbnails(getContainer())
      const swatch = finishSwatchUrl("brushed-silver")!
      expect(await lineThumb(before.order.id)).toBe(swatch)
      const svg = await api.get(new URL(swatch, "http://x").pathname)
      expect(svg.headers["content-type"]).toContain("image/svg+xml")
      expect(svg.data).toContain("Хром брашированный")
    })
  },
})
