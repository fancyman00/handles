import { Modules, ModuleProvider } from "@medusajs/framework/utils"
import PsbPaymentProviderService from "./service"

export default ModuleProvider(Modules.PAYMENT, {
  services: [PsbPaymentProviderService],
})
