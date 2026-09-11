import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SUPPORT_CHAT_MODULE } from "../../../../../modules/support-chat"

/**
 * The training set: one JSON object per line, approved pairs only.
 *
 * The shape is the chat-message format every current fine-tuning pipeline
 * reads ({"messages":[{role,content}…]}), so the file goes straight into one
 * without a conversion step. Drafts and raw transcripts stay out: they carry
 * greetings, order numbers and addresses that have no business in a model.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service: any = req.scope.resolve(SUPPORT_CHAT_MODULE)

  const system =
    process.env.SUPPORT_EXPORT_SYSTEM_PROMPT?.trim() ||
    "Ты — консультант магазина мебельных ручек. Отвечай кратко и по делу."

  const items = await service.listKnowledgeItems(
    { status: "approved" },
    { order: { created_at: "ASC" } }
  )

  const lines = items.map((item: any) =>
    JSON.stringify({
      messages: [
        { role: "system", content: system },
        { role: "user", content: item.question },
        { role: "assistant", content: item.answer },
      ],
      topic: item.topic ?? undefined,
    })
  )

  const stamp = new Date().toISOString().slice(0, 10)
  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8")
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="support-knowledge-${stamp}.jsonl"`
  )
  return res.send(lines.join("\n") + (lines.length ? "\n" : ""))
}
