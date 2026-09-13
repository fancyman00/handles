import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listVariantPrices } from "../../../../../../modules/handles-catalog/variant-prices"

/** Live variant prices for the handles widget grid. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const productId = req.params.id

  if (!productId) {
    return res.status(400).json({ message: "Product id is required." })
  }

  try {
    const result = await listVariantPrices(req.scope, productId)
    return res.json(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load prices."
    return res.status(400).json({ message })
  }
}
