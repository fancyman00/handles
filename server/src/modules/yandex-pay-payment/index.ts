import { Modules, ModuleProvider } from "@medusajs/framework/utils"
import YandexPayPaymentProviderService from "./service"

export default ModuleProvider(Modules.PAYMENT, {
  services: [YandexPayPaymentProviderService],
})
