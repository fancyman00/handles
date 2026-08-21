import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import {
  DEFAULT_HANDLES_MOUNTING,
  METADATA_MOUNTING,
  serializeMounting,
} from "../modules/handles-catalog/mounting-guide"
import { DEFAULT_HANDLES_SIZES_MM } from "../modules/handles-catalog/constants"
import { serializeSizes } from "../modules/handles-catalog/parse-config"

/**
 * Backfill length→fastening guide onto every product that looks like a handle.
 *
 *   cd server && npx medusa exec ./src/scripts/seed-mounting-guide.ts
 */
export default async function seedMountingGuide({ container }: ExecArgs) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "title", "metadata"],
  })

  const mountingJson = serializeMounting(DEFAULT_HANDLES_MOUNTING)
  const sizesJson = serializeSizes([...DEFAULT_HANDLES_SIZES_MM])
  let updated = 0

  for (const product of products ?? []) {
    const md = { ...((product.metadata ?? {}) as Record<string, unknown>) }
    const looksLikeHandle =
      Boolean(md.handles_shape) ||
      Boolean(md.handles_sizes) ||
      Boolean(md.handles_sku_prefix) ||
      Boolean(md.handles_model_url)

    if (!looksLikeHandle) continue

    md[METADATA_MOUNTING] = mountingJson
    if (!md.handles_sizes) {
      md.handles_sizes = sizesJson
    }

    await updateProductsWorkflow(container).run({
      input: {
        selector: { id: product.id },
        update: { metadata: md },
      },
    })
    updated += 1
    logger.info(
      `Mounting guide → ${product.handle ?? product.id} (${product.title ?? ""})`
    )
  }

  logger.info(`Mounting guide seed finished. Updated ${updated} product(s).`)
}
