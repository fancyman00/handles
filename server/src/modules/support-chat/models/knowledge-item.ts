import { model } from "@medusajs/framework/utils"

/**
 * A curated question → answer pair the Seller lifted out of a SupportThread.
 * The raw threads stay as they were written; this is the hand-checked layer on
 * top, and it — not the transcript — is what the JSONL export feeds to a model
 * later. `source_message_id` is the Seller reply it was made from, so the same
 * answer is not filed twice.
 */
export const KnowledgeItem = model
  .define("support_knowledge_item", {
    id: model.id().primaryKey(),
    question: model.text(),
    answer: model.text(),
    topic: model.text().nullable(),
    status: model.enum(["draft", "approved"]).default("approved"),
    thread_id: model.text().nullable(),
    source_message_id: model.text().nullable(),
  })
  .indexes([
    { on: ["status"] },
    { on: ["source_message_id"], unique: true, where: "source_message_id IS NOT NULL" },
  ])
