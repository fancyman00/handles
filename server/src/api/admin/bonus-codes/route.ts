import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  DISCOUNT_PERCENT,
  MAX_DISCOUNT_PERCENT,
  isBonus,
  normalizeCustomCode,
  parsePercent,
} from "../../../modules/bonus-card/codes"
import { BonusError, generateBatch } from "../../../modules/bonus-card/lib"

const MAX_BATCH = 5000

/** Batches with how many cards are untouched, held on a cart, or spent — by bonus. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const pg = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  // `?batch=` → every code of that batch with its state, to print or re-export.
  if (typeof req.query.batch === "string") {
    const codes = await pg("bonus_code")
      .whereNull("deleted_at")
      .where({ batch: req.query.batch })
      .select("code", "status", "bonus", "percent", "used_at")
      .orderBy("code", "asc")
    return res.json({ batch: req.query.batch, codes })
  }
  const batches = await pg("bonus_code")
    .whereNull("deleted_at")
    .groupBy("batch", "bonus", "percent")
    .select(
      "batch",
      "bonus",
      "percent",
      pg.raw("min(created_at) as created_at"),
      pg.raw("count(*)::int as total"),
      pg.raw("count(*) filter (where status = 'used')::int as used"),
      pg.raw("count(*) filter (where status = 'chosen')::int as chosen")
    )
    .orderBy("created_at", "desc")
  const recent = await pg("bonus_code")
    .whereNull("deleted_at")
    .whereNot("status", "new")
    .select("code", "batch", "status", "bonus", "percent", "order_id", "customer_id", "used_at", "updated_at")
    .orderBy("updated_at", "desc")
    .limit(50)
  return res.json({ batches, recent })
}

/**
 * Body `{ bonus, percent?, batch, count }` → generated codes for printing, or
 * `{ bonus, batch, code }` → one code the Seller typed for a particular client.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as {
    count?: unknown
    batch?: unknown
    bonus?: unknown
    code?: unknown
    percent?: unknown
  }
  if (!isBonus(body.bonus)) return res.status(400).json({ message: "Выберите бонус" })
  const percent =
    body.bonus === "discount5" ? parsePercent(body.percent ?? DISCOUNT_PERCENT) : null
  if (body.bonus === "discount5" && percent == null) {
    return res.status(400).json({ message: `Скидка — целое число от 1 до ${MAX_DISCOUNT_PERCENT}%` })
  }
  const batch = typeof body.batch === "string" ? body.batch.trim().slice(0, 80) : ""
  if (!batch) return res.status(400).json({ message: "Назовите партию" })

  const typed = typeof body.code === "string" ? body.code.trim() : ""
  const customCode = typed ? normalizeCustomCode(typed) : null
  if (typed && !customCode) {
    return res.status(400).json({
      message: "Код — от 3 до 32 букв, цифр или дефисов, без пробелов",
    })
  }
  const count = customCode ? 1 : Math.floor(Number(body.count))
  if (!Number.isFinite(count) || count < 1 || count > MAX_BATCH) {
    return res.status(400).json({ message: `Количество — от 1 до ${MAX_BATCH}` })
  }
  try {
    const codes = await generateBatch(req.scope, {
      count,
      batch,
      bonus: body.bonus,
      percent,
      customCode,
    })
    return res.json({ batch, bonus: body.bonus, percent, codes })
  } catch (error) {
    if (error instanceof BonusError) {
      return res.status(error.status).json({ message: error.message })
    }
    throw error
  }
}
