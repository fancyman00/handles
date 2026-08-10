import { Modules, defineConfig } from "@medusajs/framework/utils"

const STORE_CORS = process.env.STORE_CORS || "http://localhost:3000"
const ADMIN_CORS = process.env.ADMIN_CORS || "http://localhost:7001,http://localhost:9000"
const AUTH_CORS =
  process.env.AUTH_CORS || "http://localhost:3000,http://localhost:7001,http://localhost:9000"
const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const STOREFRONT_URL = process.env.STOREFRONT_URL || "http://localhost:3000"
const psbEnabled = process.env.PSB_ENABLED === "true"
const modulbankEnabled = process.env.MODULBANK_ENABLED === "true"
const yandexDeliveryEnabled = process.env.YANDEX_DELIVERY_ENABLED === "true"
const ozonDeliveryEnabled = process.env.OZON_DELIVERY_ENABLED === "true"

const databaseUrl = process.env.DATABASE_URL ?? ""
const disableDbSsl =
  process.env.PGSSLMODE === "disable" ||
  /\bssl_?mode=disable\b/i.test(databaseUrl)

export default defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: process.env.REDIS_URL,
    ...(disableDbSsl
      ? {
          databaseDriverOptions: {
            ssl: false,
          },
        }
      : {}),
    http: {
      storeCors: STORE_CORS,
      adminCors: ADMIN_CORS,
      authCors: AUTH_CORS,
      jwtSecret: process.env.JWT_SECRET || "development-jwt-secret-change-me",
      cookieSecret: process.env.COOKIE_SECRET || "development-cookie-secret-change-me",
    },
  },
  admin: {
    disable: false,
    path: "/app",
    backendUrl: MEDUSA_BACKEND_URL,
    storefrontUrl: STOREFRONT_URL,
  },
  modules: [
    {
      resolve: "@medusajs/medusa/fulfillment",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/fulfillment-manual",
            id: "manual",
          },
          ...(ozonDeliveryEnabled
            ? [
                {
                  resolve: "./src/modules/ozon-fulfillment",
                  id: "ozon",
                  options: {
                    apiUrl: process.env.OZON_DELIVERY_API_URL || "https://api-seller.ozon.ru",
                    clientId: process.env.OZON_CLIENT_ID,
                    apiKey: process.env.OZON_API_KEY,
                    timeoutMs: Number(process.env.OZON_DELIVERY_TIMEOUT_MS || 10000),
                  },
                },
              ]
            : []),
          ...(yandexDeliveryEnabled
            ? [
                {
                  resolve: "./src/modules/yandex-fulfillment",
                  id: "yandex",
                  options: {
                    apiUrl:
                      process.env.YANDEX_DELIVERY_API_URL ||
                      "https://b2b-authproxy.taxi.yandex.net",
                    token: process.env.YANDEX_DELIVERY_TOKEN,
                    stationId: process.env.YANDEX_DELIVERY_STATION_ID,
                    merchantId: process.env.YANDEX_DELIVERY_MERCHANT_ID,
                    timeoutMs: Number(process.env.YANDEX_DELIVERY_TIMEOUT_MS || 10000),
                    defaultWeightGrams: Number(process.env.DELIVERY_DEFAULT_WEIGHT_GRAMS || 1000),
                    defaultLengthCm: Number(process.env.DELIVERY_DEFAULT_LENGTH_CM || 30),
                    defaultWidthCm: Number(process.env.DELIVERY_DEFAULT_WIDTH_CM || 20),
                    defaultHeightCm: Number(process.env.DELIVERY_DEFAULT_HEIGHT_CM || 10),
                  },
                },
              ]
            : []),
        ],
      },
    },
    ...(psbEnabled || modulbankEnabled
      ? [
          {
            resolve: "@medusajs/medusa/payment",
            options: {
              providers: [
                ...(modulbankEnabled
                  ? [{
                      resolve: "./src/modules/modulbank-payment",
                      id: "modulbank",
                      options: {
                        paymentUrl:
                          process.env.MODULBANK_PAYMENT_URL || "https://pay.modulbank.ru/pay",
                        merchant: process.env.MODULBANK_MERCHANT,
                        secretKey: process.env.MODULBANK_SECRET_KEY,
                        testMode: process.env.MODULBANK_TEST_MODE !== "false",
                        storefrontUrl: STOREFRONT_URL,
                        backendUrl: MEDUSA_BACKEND_URL,
                      },
                    }]
                  : []),
                ...(psbEnabled ? [{
                  resolve: "./src/modules/psb-payment",
                  id: "psb",
                  options: {
                    gatewayUrl:
                      process.env.PSB_GATEWAY_URL ||
                      "https://test.3ds.payment.ru/cgi-bin/cgi_link",
                    terminal: process.env.PSB_TERMINAL,
                    merchant: process.env.PSB_MERCHANT,
                    merchantName: process.env.PSB_MERCHANT_NAME,
                    component1: process.env.PSB_COMPONENT_1,
                    component2: process.env.PSB_COMPONENT_2,
                    storefrontUrl: STOREFRONT_URL,
                    backendUrl: MEDUSA_BACKEND_URL,
                  },
                }] : []),
              ],
            },
          },
        ]
      : []),
    {
      resolve: "@medusajs/medusa/file",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/file-local",
            id: "local",
            options: {
              upload_dir: "static/uploads",
              backend_url: `${MEDUSA_BACKEND_URL}/static/uploads`,
            },
          },
        ],
      },
    },
  ],
})
