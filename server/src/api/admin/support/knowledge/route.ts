import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SUPPORT_CHAT_MODULE } from "../../../../modules/support-chat"
import { normalizeBody } from "../../../../modules/support-chat/lib"

/** The curated pairs, newest first. `status=draft` shows what still needs a pass. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service: any = req.scope.resolve(SUPPORT_CHAT_MODULE)

  const status = req.query.status as string | undefined
  const filters: Record<string, unknown> = {}
  if (status && ["draft", "approved"].includes(status)) {
    filters.status = status
  }

  const [items, count] = await service.listAndCountKnowledgeItems(filters, {
    order: { created_at: "DESC" },
    take: Math.min(Number(req.query.limit ?? 100) || 100, 500),
    skip: Number(req.query.offset ?? 0) || 0,
  })

  return res.json({ knowledge_items: items, count })
}

/**
 * File a question → answer pair. The Seller may edit both texts before saving
 * — the transcript keeps what was actually said, this keeps what is worth
 * teaching. Filing the same Seller reply twice returns the existing item
 * rather than a duplicate the export would then repeat.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const service: any = req.scope.resolve(SUPPORT_CHAT_MODULE)
  const body = (req.body ?? {}) as Record<string, unknown>

  const question = normalizeBody(body.question)
  const answer = normalizeBody(body.answer)
  if (!question || !answer) {
    return res.status(400).json({ message: "Both question and answer are required" })
  }

  const sourceMessageId = (body.source_message_id as string | null) || null
  if (sourceMessageId) {
    const [existing] = await service.listKnowledgeItems({
      source_message_id: sourceMessageId,
    })
    if (existing) {
      return res.json({ knowledge_item: existing, already_filed: true })
    }
  }

  const item = await service.createKnowledgeItems({
    question,
    answer,
    topic: typeof body.topic === "string" ? body.topic.trim().slice(0, 120) || null : null,
    status: body.status === "draft" ? "draft" : "approved",
    thread_id: (body.thread_id as string | null) || null,
    source_message_id: sourceMessageId,
  })

  return res.json({ knowledge_item: item })
}
