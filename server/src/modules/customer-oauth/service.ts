import { MedusaService } from "@medusajs/framework/utils"
import { SignInMethod } from "./models/sign-in-method"

class CustomerOAuthService extends MedusaService({
  SignInMethod,
}) {}

export default CustomerOAuthService
