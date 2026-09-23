import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import RobokassaPaymentProviderService from "./service"

export default ModuleProvider(Modules.PAYMENT, {
  services: [RobokassaPaymentProviderService],
})
