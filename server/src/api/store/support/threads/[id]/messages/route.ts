import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  appendVisitorMessage,
  publicMessage,
  publicThread,
} from "../../../../../../modules/support-chat/lib"

/** Add the visitor's next line to a thread they hold the key for. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as Record<string, unknown>

  const result = await appendVisitorMessage(req.scope, {
    threadId: req.params.id,
    key: String(body.key ?? ""),
    body: String(body.message ?? ""),
  })

  if (!result.ok) {
    return res.status(result.status).json({ message: result.reason })
  }

  return res.json({
    thread: publicThread(result.thread),
    message: publicMessage(result.message),
  })
}
