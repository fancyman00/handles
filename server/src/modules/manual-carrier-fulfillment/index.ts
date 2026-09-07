import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import ManualCarrierFulfillmentService from "./service"

export default ModuleProvider(Modules.FULFILLMENT, {
  services: [ManualCarrierFulfillmentService],
})
