import { Modules, defineConfig } from "@medusajs/framework/utils"

const STORE_CORS = process.env.STORE_CORS || "http://localhost:3000"
const ADMIN_CORS = process.env.ADMIN_CORS || "http://localhost:7001,http://localhost:9000"
const AUTH_CORS =
  process.env.AUTH_CORS || "http://localhost:3000,http://localhost:7001,http://localhost:9000"
const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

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
    storefrontUrl: process.env.STOREFRONT_URL || "http://localhost:3000",
  },
  modules: [
    {
      resolve: "@medusajs/medusa/file",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/file-local",
            id: "local",
            options: {
              upload_dir: "static/uploads",
              backend_url: `${MEDUSA_BACKEND_URL}/static`,
            },
          },
        ],
      },
    },
  ],
})
