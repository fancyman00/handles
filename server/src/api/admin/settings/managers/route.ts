import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  MANAGER_LISTS,
  parseEmailList,
  readManagerEmails,
  saveManagerEmails,
  type ManagerList,
} from "../../../../modules/smtp-notification/managers"

function respond(res: MedusaResponse, lists: Record<ManagerList, string[]>) {
  return res.json({ ...lists, fallback: parseEmailList(process.env.SMTP_USER)[0] ?? null })
}

/** Both saved lists plus where letters go when a list is empty. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  return respond(res, await readManagerEmails(req.scope))
}

/**
 * Replace the lists that are present in the body (`orders`, `support`); each
 * accepts an array or one comma/newline separated string. A list left out of
 * the body is untouched.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as Partial<Record<ManagerList, unknown>>
  const lists: Partial<Record<ManagerList, string[]>> = {}
  for (const list of MANAGER_LISTS) {
    if (body[list] === undefined) continue
    const raw = body[list]
    lists[list] = (Array.isArray(raw) ? raw : [String(raw ?? "")]).map(String)
  }
  return respond(res, await saveManagerEmails(req.scope, lists))
}
