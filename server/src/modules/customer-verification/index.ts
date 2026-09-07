import { Module } from "@medusajs/framework/utils"
import CustomerVerificationService from "./service"

export const CUSTOMER_VERIFICATION_MODULE = "customer_verification"

export default Module(CUSTOMER_VERIFICATION_MODULE, {
  service: CustomerVerificationService,
})
