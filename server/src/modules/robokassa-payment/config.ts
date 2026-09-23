export type RobokassaHashAlgorithm = "md5" | "sha256" | "sha512"

export type RobokassaPaymentOptions = {
  paymentUrl: string
  opStateUrl: string
  refundUrl: string
  merchantLogin: string
  password1: string
  password2: string
  password3: string
  hashAlgorithm: RobokassaHashAlgorithm
  testMode: boolean
  storefrontUrl: string
  timeoutMs: number
  receipt: {
    sno: string
    vat: string
    paymentObject: string
    paymentMethod: string
  }
}

/** Provider id produced by Medusa from module id + provider id. */
export const ROBOKASSA_PROVIDER_ID = "pp_robokassa_robokassa"

/** Configure this URL as Result URL (POST) in the Robokassa cabinet. */
export const ROBOKASSA_CALLBACK_PATH = "/hooks/robokassa"

export function robokassaOptionsFromEnv(env: NodeJS.ProcessEnv = process.env): RobokassaPaymentOptions {
  const algorithm = env.ROBOKASSA_HASH_ALGORITHM?.trim().toLowerCase()
  const hashAlgorithm: RobokassaHashAlgorithm =
    algorithm === "sha256" || algorithm === "sha512" ? algorithm : "md5"

  return {
    paymentUrl:
      env.ROBOKASSA_PAYMENT_URL?.trim() || "https://auth.robokassa.ru/Merchant/Index.aspx",
    opStateUrl:
      env.ROBOKASSA_OP_STATE_URL?.trim() ||
      "https://auth.robokassa.ru/Merchant/WebService/Service.asmx/OpStateExt",
    refundUrl:
      env.ROBOKASSA_REFUND_URL?.trim() ||
      "https://services.robokassa.ru/RefundService/Refund/Create",
    merchantLogin: env.ROBOKASSA_MERCHANT_LOGIN?.trim() ?? "",
    password1: env.ROBOKASSA_PASSWORD_1?.trim() ?? "",
    password2: env.ROBOKASSA_PASSWORD_2?.trim() ?? "",
    password3: env.ROBOKASSA_PASSWORD_3?.trim() ?? "",
    hashAlgorithm,
    testMode: env.ROBOKASSA_TEST_MODE?.trim().toLowerCase() === "true",
    storefrontUrl: env.STOREFRONT_URL?.trim() || "http://localhost:3000",
    timeoutMs: Number(env.ROBOKASSA_TIMEOUT_MS || 10000),
    receipt: {
      sno: env.ROBOKASSA_SNO?.trim() || "usn_income",
      vat: env.ROBOKASSA_VAT?.trim() || "none",
      paymentObject: env.ROBOKASSA_PAYMENT_OBJECT?.trim() || "commodity",
      paymentMethod: env.ROBOKASSA_PAYMENT_METHOD?.trim() || "full_payment",
    },
  }
}

export function robokassaConfigured(env: NodeJS.ProcessEnv = process.env) {
  return Boolean(
    env.ROBOKASSA_MERCHANT_LOGIN?.trim() &&
      env.ROBOKASSA_PASSWORD_1?.trim() &&
      env.ROBOKASSA_PASSWORD_2?.trim()
  )
}
