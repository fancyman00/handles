import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { generateBatch } from "../../../modules/bonus-card/lib"

const MAX_BATCH = 5000

/** Batches with how many cards are untouched, held on a cart, or spent — by bonus. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const pg = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  // `?batch=` → every code of that batch with its state, to print or re-export.
  if (typeof req.query.batch === "string") {
    const codes = await pg("bonus_code")
      .whereNull("deleted_at")
      .where({ batch: req.query.batch })
      .select("code", "status", "bonus", "used_at")
      .orderBy("code", "asc")
    return res.json({ batch: req.query.batch, codes })
  }
  const batches = await pg("bonus_code")
    .whereNull("deleted_at")
    .groupBy("batch")
    .select(
      "batch",
      pg.raw("min(created_at) as created_at"),
      pg.raw("count(*)::int as total"),
      pg.raw("count(*) filter (where status = 'used')::int as used"),
      pg.raw("count(*) filter (where status = 'chosen')::int as chosen"),
      pg.raw("count(*) filter (where status = 'used' and bonus = 'discount5')::int as discount5"),
      pg.raw("count(*) filter (where status = 'used' and bonus = 'privilege3')::int as privilege3"),
      pg.raw("count(*) filter (where status = 'used' and bonus = 'free_delivery')::int as free_delivery")
    )
    .orderBy("created_at", "desc")
  const recent = await pg("bonus_code")
    .whereNull("deleted_at")
    .whereNot("status", "new")
    .select("code", "batch", "status", "bonus", "order_id", "customer_id", "used_at", "updated_at")
    .orderBy("updated_at", "desc")
    .limit(50)
  return res.json({ batches, recent })
}

/** Body `{ count, batch }` → the new codes, for the print shop. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as { count?: unknown; batch?: unknown }
  const count = Math.floor(Number(body.count))
  const batch = typeof body.batch === "string" ? body.batch.trim().slice(0, 80) : ""
  if (!Number.isFinite(count) || count < 1 || count > MAX_BATCH) {
    return res.status(400).json({ message: `Количество — от 1 до ${MAX_BATCH}` })
  }
  if (!batch) return res.status(400).json({ message: "Назовите партию" })
  const codes = await generateBatch(req.scope, count, batch)
  return res.json({ batch, codes })
}
