import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SUPPORT_CHAT_MODULE } from "../../../../../modules/support-chat"
import { normalizeBody } from "../../../../../modules/support-chat/lib"

/** Rewrite a filed pair — the wording is what a model would learn. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const service: any = req.scope.resolve(SUPPORT_CHAT_MODULE)
  const body = (req.body ?? {}) as Record<string, unknown>

  try {
    await service.retrieveKnowledgeItem(req.params.id)
  } catch {
    return res.status(404).json({ message: "Knowledge item not found" })
  }

  const update: Record<string, unknown> = { id: req.params.id }
  if (body.question !== undefined) {
    const question = normalizeBody(body.question)
    if (!question) return res.status(400).json({ message: "Empty question" })
    update.question = question
  }
  if (body.answer !== undefined) {
    const answer = normalizeBody(body.answer)
    if (!answer) return res.status(400).json({ message: "Empty answer" })
    update.answer = answer
  }
  if (body.topic !== undefined) {
    update.topic =
      typeof body.topic === "string" ? body.topic.trim().slice(0, 120) || null : null
  }
  if (body.status !== undefined) {
    if (!["draft", "approved"].includes(String(body.status))) {
      return res.status(400).json({ message: "Unknown status" })
    }
    update.status = body.status
  }

  const [item] = await service.updateKnowledgeItems([update])
  return res.json({ knowledge_item: item })
}

/** Drop a pair that turned out to be wrong, before it teaches anything. */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const service: any = req.scope.resolve(SUPPORT_CHAT_MODULE)

  try {
    await service.retrieveKnowledgeItem(req.params.id)
  } catch {
    return res.status(404).json({ message: "Knowledge item not found" })
  }

  await service.deleteKnowledgeItems([req.params.id])
  return res.json({ id: req.params.id, deleted: true })
}
