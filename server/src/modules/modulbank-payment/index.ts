import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import ModulbankPaymentProviderService from "./service"

export default ModuleProvider(Modules.PAYMENT, {
  services: [ModulbankPaymentProviderService],
})
