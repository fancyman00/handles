import { MedusaService } from "@medusajs/framework/utils"
import { KnowledgeItem } from "./models/knowledge-item"
import { SupportMessage } from "./models/support-message"
import { SupportThread } from "./models/support-thread"

class SupportChatService extends MedusaService({
  SupportThread,
  SupportMessage,
  KnowledgeItem,
}) {}

export default SupportChatService
