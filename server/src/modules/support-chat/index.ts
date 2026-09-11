import { Module } from "@medusajs/framework/utils"
import SupportChatService from "./service"

export const SUPPORT_CHAT_MODULE = "support_chat"

export default Module(SUPPORT_CHAT_MODULE, {
  service: SupportChatService,
})
