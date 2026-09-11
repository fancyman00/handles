import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  appendSellerMessage,
  publicMessage,
  publicThread,
  questionBefore,
} from "../../../../../../modules/support-chat/lib"

/**
 * The Seller's answer. It is mailed to the visitor when they left an address,
 * and comes back with the question it answers so the dashboard can offer to
 * file the pair in the knowledge base right away.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as Record<string, unknown>

  const result = await appendSellerMessage(req.scope, {
    threadId: req.params.id,
    body: String(body.message ?? ""),
  })

  if (!result.ok) {
    return res.status(result.status).json({ message: result.reason })
  }

  return res.json({
    thread: publicThread(result.thread),
    message: publicMessage(result.message),
    answers_question: await questionBefore(req.scope, result.message),
  })
}
