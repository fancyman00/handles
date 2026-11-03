import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { isBonus, normalizeCode } from "../../../../modules/bonus-card/codes"
import { BonusError, chooseBonus, findCode } from "../../../../modules/bonus-card/lib"

/**
 * Is this an insert-card code, and what state is it in? The checkout calls
 * this before treating the text as an ordinary promo code: a card code opens
 * the bonus choice instead.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const code = normalizeCode(req.params.code)
  const row = code ? await findCode(req.scope, code) : null
  if (!row) return res.status(404).json({ message: "Not a card code" })
  return res.json({
    code: row.code,
    status: row.status,
    bonus: row.bonus,
    cart_id: row.status === "chosen" ? row.cart_id : null,
  })
}

/** Body `{ bonus, cart_id }` — pick the card's one bonus. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const code = normalizeCode(req.params.code)
  const body = (req.body ?? {}) as { bonus?: unknown; cart_id?: unknown }
  if (!code) return res.status(404).json({ message: "Такого кода нет." })
  if (!isBonus(body.bonus)) return res.status(400).json({ message: "Выберите бонус." })
  try {
    const row = await chooseBonus(req.scope, {
      code,
      bonus: body.bonus,
      cartId: typeof body.cart_id === "string" ? body.cart_id : null,
      customerId: req.auth_context?.actor_id ?? null,
    })
    return res.json({ code: row.code, status: row.status, bonus: row.bonus })
  } catch (error) {
    if (error instanceof BonusError) {
      return res.status(error.status).json({ message: error.message })
    }
    throw error
  }
}
