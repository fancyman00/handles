import { MedusaService } from "@medusajs/framework/utils"
import { EmailVerification } from "./models/email-verification"

class CustomerVerificationService extends MedusaService({
  EmailVerification,
}) {}

export default CustomerVerificationService
