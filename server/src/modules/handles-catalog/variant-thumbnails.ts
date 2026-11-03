import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { METADATA_VARIANT_FINISH } from "./constants"
import { finishSwatchUrl } from "./finish-swatch"

/**
 * A variant's thumbnail is the first product photo the Seller tagged with its
 * finish (product metadata `handles_photo_finishes`: upload file name →
 * colour id). Medusa copies `variant.thumbnail` onto cart and order lines, so
 * the order shows a brushed-chrome handle for brushed chrome instead of the
 * product cover, whatever colour that happens to be. A finish without a
 * tagged photo gets a swatch in its colour (see finish-swatch.ts).
 */

/** `…/static/uploads/<name>?x` → `<name>`, the key the Admin widget saves. */
export function photoKey(url: string): string {
  const marker = "/static/uploads/"
  const at = url.indexOf(marker)
  return at < 0 ? url : url.slice(at + marker.length).split(/[?#]/, 1)[0]
}

export function parsePhotoFinishes(raw: unknown): Record<string, string> {
  if (typeof raw !== "string" || !raw.trim()) return {}
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {}
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string" && Boolean(entry[1])
      )
    )
  } catch {
    return {}
  }
}

/** Colour id → its first tagged photo URL, in the product's image order. */
export function thumbnailsByFinish(
  images: { url: string; rank?: number | null }[] | null | undefined,
  photoFinishesRaw: unknown
): Map<string, string> {
  const finishes = parsePhotoFinishes(photoFinishesRaw)
  const out = new Map<string, string>()
  const ordered = [...(images ?? [])].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
  for (const image of ordered) {
    const finish = finishes[photoKey(image.url)]
    if (finish && !out.has(finish)) out.set(finish, image.url)
  }
  return out
}

/**
 * Point every variant at its finish photo, and fix the lines of Orders not yet
 * shipped that still show another photo. Idempotent: touches only rows whose
 * thumbnail differs, so it is cheap to run on every boot.
 */
export async function syncVariantThumbnails(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const productModule = container.resolve(Modules.PRODUCT)
  const orderModule = container.resolve(Modules.ORDER)

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "thumbnail", "metadata", "images.url", "images.rank", "variants.id", "variants.thumbnail", "variants.metadata"],
  })

  const wanted = new Map<string, string | null>()
  const variantUpdates: { id: string; thumbnail: string | null }[] = []
  for (const product of products as any[]) {
    const byFinish = thumbnailsByFinish(product.images, product.metadata?.handles_photo_finishes)
    for (const variant of product.variants ?? []) {
      const finish = variant.metadata?.[METADATA_VARIANT_FINISH]
      // No photo of this finish: a drawn swatch in its colour, never the
      // cover (which may show another colour).
      const thumbnail =
        typeof finish === "string" ? byFinish.get(finish) ?? finishSwatchUrl(finish) : null
      wanted.set(variant.id, thumbnail ?? product.thumbnail ?? null)
      if ((variant.thumbnail ?? null) !== thumbnail) {
        variantUpdates.push({ id: variant.id, thumbnail })
      }
    }
  }
  for (const update of variantUpdates) {
    await productModule.updateProductVariants(update.id, { thumbnail: update.thumbnail })
  }

  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "status", "fulfillment_status", "items.id", "items.variant_id", "items.thumbnail"],
    filters: { status: { $nin: ["canceled", "archived", "completed"] } } as any,
  })
  let lines = 0
  for (const order of orders as any[]) {
    for (const item of order.items ?? []) {
      const thumbnail = item.variant_id ? wanted.get(item.variant_id) : undefined
      if (thumbnail && item.thumbnail !== thumbnail) {
        await orderModule.updateOrderLineItems(item.id, { thumbnail })
        lines++
      }
    }
  }
  return { variants: variantUpdates.length, orderLines: lines }
}
