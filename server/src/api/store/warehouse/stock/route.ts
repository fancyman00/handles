import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MoySkladClient } from "../../../../modules/warehouse/moysklad-client"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const sku = getQueryValue(req.query.sku)

  if (!sku) {
    return res.status(400).json({
      message: "Query parameter `sku` is required.",
    })
  }

  try {
    const client = new MoySkladClient()
    const stock = await client.getStockBySku(sku)

    if (!stock) {
      return res.status(404).json({
        message: "Stock item was not found in MoySklad.",
        sku,
      })
    }

    return res.json({ stock })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown MoySklad error"

    return res.status(502).json({
      message,
      sku,
    })
  }
}

function getQueryValue(value: unknown) {
  if (Array.isArray(value)) {
    return typeof value[0] === "string" ? value[0].trim() : ""
  }

  return typeof value === "string" ? value.trim() : ""
}
