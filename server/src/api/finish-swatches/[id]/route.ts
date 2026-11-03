import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { finishSwatchSvg } from "../../../modules/handles-catalog/finish-swatch"

/** `GET /finish-swatches/brushed-silver.svg` — public, used as a line thumbnail. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const svg = finishSwatchSvg(String(req.params.id).replace(/\.svg$/i, ""))
  if (!svg) {
    res.status(404).json({ message: "Unknown finish" })
    return
  }
  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8")
  res.setHeader("Cache-Control", "public, max-age=86400")
  res.send(svg)
}
