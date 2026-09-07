import { Module } from "@medusajs/framework/utils"
import CustomerOAuthService from "./service"

export const CUSTOMER_OAUTH_MODULE = "customer_oauth"

export default Module(CUSTOMER_OAUTH_MODULE, {
  service: CustomerOAuthService,
})
