// @ts-nocheck
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import type { HandlesColorDef } from "../modules/handles-catalog/constants"
import { serializeColors } from "../modules/handles-catalog/parse-config"

const COLOR_LABELS = {
  "matte-gold": "Золото брашированное",
  "matte-black": "Чёрный брашированный",
  "brushed-silver": "Хром",
  "matte-white": "Белый",
  "matte-black-premium": "Чёрный шагрень",
}

const COLOR_ORDER = [
  "matte-gold",
  "matte-black",
  "brushed-silver",
  "matte-white",
  "matte-black-premium",
]

const PROFILE_BY_HANDLE = {
  handles: { prefix: "ruchka", shape: "arc-bow" },
  pryamaya: { prefix: "ruchka_pryamaya", shape: "architectural-bar" },
}

function backendOrigin() {
  return (
    process.env.MEDUSA_BACKEND_URL ||
    process.env.VITE_BACKEND_URL ||
    "http://localhost:9000"
  ).replace(/\/$/, "")
}

function rewriteAssetUrl(url) {
  if (!url) return undefined
  const marker = "/static/uploads/"
  const idx = url.indexOf(marker)
  if (idx < 0) return url
  const asset = url.slice(idx)
  const origin = backendOrigin()
  return origin ? `${origin}${asset}` : asset
}

function parseExistingColors(raw) {
  if (raw == null || raw === "") return []
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((item) => {
        if (!item || typeof item !== "object") return null
        const id = String(item.id ?? "").trim().toLowerCase()
        if (!id) return null
        return {
          id,
          label: String(item.label ?? id).trim(),
          textureUrl: String(item.textureUrl ?? "").trim() || undefined,
          modelUrl: String(item.modelUrl ?? "").trim() || undefined,
        }
      })
      .filter(Boolean)
  } catch {
    return []
  }
}

/**
 * Attach per-finish GLBs from /static/uploads onto handles_colors.modelUrl.
 *
 *   docker exec handles_medusa_backend npx medusa exec ./src/scripts/attach-finish-glbs.ts
 */
export default async function attachFinishGlbs({ container }: ExecArgs) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const origin = backendOrigin()

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "title", "metadata"],
  })

  let updated = 0
  for (const product of products ?? []) {
    const profile = PROFILE_BY_HANDLE[product.handle]
    if (!profile) continue

    const md = { ...((product.metadata ?? {}) as Record<string, unknown>) }
    const existing = parseExistingColors(md.handles_colors)
    const byId = new Map(existing.map((color) => [color.id, color]))
    const colors: HandlesColorDef[] = COLOR_ORDER.map((id) => {
      const prev = byId.get(id)
      const textureUrl = rewriteAssetUrl(prev?.textureUrl)
      const modelUrl = `${origin}/static/uploads/${profile.prefix}-${id}.glb`
      return {
        id,
        label: COLOR_LABELS[id] ?? prev?.label ?? id,
        ...(textureUrl ? { textureUrl } : {}),
        modelUrl,
      }
    })

    md.handles_colors = serializeColors(colors)
    md.handles_model_url = `${origin}/static/uploads/${profile.prefix}-matte-gold.glb`
    md.handles_shape = profile.shape

    await updateProductsWorkflow(container).run({
      input: {
        selector: { id: product.id },
        update: { metadata: md },
      },
    })
    updated += 1
    logger.info(`Finish GLBs → ${product.handle}`)
  }

  logger.info(`Attached finish GLBs on ${updated} product(s).`)
}
