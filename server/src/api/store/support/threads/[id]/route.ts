import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  authorizeThread,
  listMessages,
  markVisitorRead,
  publicMessage,
  publicThread,
} from "../../../../../modules/support-chat/lib"

/**
 * Poll one thread. The widget calls this every few seconds while it is open —
 * it stays a plain read so a slow connection or a restart costs nothing but
 * the next poll.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id
  const key = req.query.key as string | undefined

  const thread = await authorizeThread(req.scope, id, key)
  if (!thread) {
    return res.status(404).json({ message: "Chat not found" })
  }

  const messages = await listMessages(req.scope, thread.id)
  if (thread.visitor_unread) {
    await markVisitorRead(req.scope, thread.id)
  }

  return res.json({
    thread: publicThread(thread),
    messages: messages.map(publicMessage),
  })
}
