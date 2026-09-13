import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { syncProductVariants } from "../../../../../../modules/handles-catalog/sync-product-variants"

type Body = {
  colorsJson?: string
  sizesJson?: string
  basePriceMajor?: number
  sizePricesJson?: string
  colorSizePricesJson?: string
  skuPrefix?: string
  metadata?: Record<string, unknown>
}

const EDITABLE_METADATA = new Set([
  "handles_shape",
  "handles_finish",
  "handles_collection",
  "handles_designer",
  "handles_year",
  "handles_feature",
  "handles_dimensions",
  "handles_materials",
  "handles_made_in",
  "handles_lead_days",
  "handles_edition",
  "handles_manifesto_quote",
  "handles_tags",
  // JSON { [upload file name]: colorId } — which finish a product photo shows.
  "handles_photo_finishes",
])

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const productId = req.params.id

  if (!productId) {
    return res.status(400).json({ message: "Product id is required." })
  }

  const body = (req.body ?? {}) as Body

  const metadata = Object.fromEntries(
    Object.entries(body.metadata ?? {})
      .filter(([key]) => EDITABLE_METADATA.has(key))
      .map(([key, value]) => [key, value == null ? "" : String(value).trim()])
  )

  try {
    const result = await syncProductVariants(req.scope, productId, {
      colorsJson: body.colorsJson,
      sizesJson: body.sizesJson,
      basePriceMajor: body.basePriceMajor,
      sizePricesJson: body.sizePricesJson,
      colorSizePricesJson: body.colorSizePricesJson,
      skuPrefix: body.skuPrefix,
      metadata,
    })
    return res.json({ result })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Variant sync failed."
    return res.status(400).json({ message })
  }
}
