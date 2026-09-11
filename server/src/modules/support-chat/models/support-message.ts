import { model } from "@medusajs/framework/utils"

/**
 * One line of a SupportThread. `author` is the side that wrote it — "visitor"
 * for the buyer, "seller" for the Admin User answering in the dashboard. The
 * raw text is kept verbatim: the knowledge base is curated from these, and a
 * cleaned-up-on-write message would lose what the buyer actually asked.
 */
export const SupportMessage = model
  .define("support_message", {
    id: model.id().primaryKey(),
    thread_id: model.text(),
    author: model.enum(["visitor", "seller"]),
    body: model.text(),
  })
  .indexes([{ on: ["thread_id", "created_at"] }])
