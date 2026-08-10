import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import YandexFulfillmentService from "./service"

export default ModuleProvider(Modules.FULFILLMENT, {
  services: [YandexFulfillmentService],
})
