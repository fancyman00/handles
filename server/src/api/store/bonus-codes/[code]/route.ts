import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { BonusError, applyCode, findCode } from "../../../../modules/bonus-card/lib"

/**
 * Is this a Seller-issued code, and what does it give? The checkout asks
 * before treating the text as an ordinary promo code.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const row = await findCode(req.scope, req.params.code)
  if (!row) return res.status(404).json({ message: "Not a bonus code" })
  return res.json({ code: row.code, status: row.status, bonus: row.bonus, percent: row.percent })
}

/** Body `{ cart_id }` — apply the code's bonus to this cart / signed-in Customer. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as { cart_id?: unknown }
  try {
    const row = await applyCode(req.scope, {
      code: req.params.code,
      cartId: typeof body.cart_id === "string" ? body.cart_id : null,
      customerId: req.auth_context?.actor_id ?? null,
    })
    return res.json({ code: row.code, status: row.status, bonus: row.bonus, percent: row.percent })
  } catch (error) {
    if (error instanceof BonusError) {
      return res.status(error.status).json({ message: error.message })
    }
    throw error
  }
}
