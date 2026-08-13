import { defineMiddlewares } from "@medusajs/framework/http"

export default defineMiddlewares({
  routes: [
    {
      matcher: "/v1/webhook",
      methods: ["POST"],
      bodyParser: { preserveRawBody: true, sizeLimit: "32kb" },
    },
  ],
})
