import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SUPPORT_CHAT_MODULE } from "../../../../../modules/support-chat"
import {
  listMessages,
  publicMessage,
  publicThread,
} from "../../../../../modules/support-chat/lib"

/** One thread with its transcript. Opening it clears the inbox badge. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service: any = req.scope.resolve(SUPPORT_CHAT_MODULE)

  let thread: any
  try {
    thread = await service.retrieveSupportThread(req.params.id)
  } catch {
    return res.status(404).json({ message: "Chat not found" })
  }

  const messages = await listMessages(req.scope, thread.id)
  if (thread.seller_unread) {
    await service.updateSupportThreads([{ id: thread.id, seller_unread: false }])
  }

  return res.json({
    thread: {
      ...publicThread(thread),
      customer_id: thread.customer_id,
      page_url: thread.page_url,
      locale: thread.locale,
      created_at: thread.created_at,
    },
    messages: messages.map(publicMessage),
  })
}

/** Change a thread's status — closing it stops the visitor from writing on. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const service: any = req.scope.resolve(SUPPORT_CHAT_MODULE)
  const status = (req.body as { status?: string })?.status

  if (!status || !["open", "answered", "closed"].includes(status)) {
    return res.status(400).json({ message: "Unknown status" })
  }

  try {
    await service.retrieveSupportThread(req.params.id)
  } catch {
    return res.status(404).json({ message: "Chat not found" })
  }

  const [thread] = await service.updateSupportThreads([
    { id: req.params.id, status },
  ])

  return res.json({ thread: publicThread(thread) })
}
