import { authenticate, defineMiddlewares } from "@medusajs/framework/http"

export default defineMiddlewares({
  routes: [
    {
      matcher: "/v1/webhook",
      methods: ["POST"],
      bodyParser: { preserveRawBody: true, sizeLimit: "32kb" },
    },
    // The support widget is open to any visitor: a question must not need a
    // sign-in. Authentication is still read when it is there, so a signed-in
    // Customer's thread carries their id.
    {
      matcher: "/store/support/threads",
      methods: ["POST"],
      middlewares: [
        authenticate("customer", ["bearer", "session"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    // Insert-card codes work for Guests too; only the 3% privilege needs the
    // signed-in Customer, which the route reads when it is there.
    {
      matcher: "/store/bonus-codes/*",
      methods: ["GET", "POST"],
      middlewares: [
        authenticate("customer", ["bearer", "session"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    // Custom Customer-scoped store routes need a signed-in Customer.
    {
      matcher: "/store/carts/*/merge",
      methods: ["POST"],
      middlewares: [authenticate("customer", ["bearer", "session"])],
    },
    {
      matcher: "/store/customers/me/orders",
      methods: ["GET"],
      middlewares: [authenticate("customer", ["bearer", "session"])],
    },
    {
      matcher: "/store/customers/me/orders/*",
      methods: ["GET"],
      middlewares: [authenticate("customer", ["bearer", "session"])],
    },
    {
      matcher: "/store/customers/me/loyalty",
      methods: ["GET"],
      middlewares: [authenticate("customer", ["bearer", "session"])],
    },
    {
      matcher: "/store/customers/me/saved-pickup-points",
      methods: ["GET", "POST"],
      middlewares: [authenticate("customer", ["bearer", "session"])],
    },
    {
      matcher: "/store/customers/me/saved-pickup-points/*",
      methods: ["DELETE"],
      middlewares: [authenticate("customer", ["bearer", "session"])],
    },
    {
      matcher: "/store/customers/me/sign-in-methods*",
      methods: ["GET", "POST", "DELETE"],
      middlewares: [authenticate("customer", ["bearer", "session"])],
    },
    {
      matcher: "/store/customers/me/verification/send",
      methods: ["POST"],
      middlewares: [authenticate("customer", ["bearer", "session"])],
    },
    {
      matcher: "/store/customers/me/email-change",
      methods: ["POST"],
      middlewares: [authenticate("customer", ["bearer", "session"])],
    },
    {
      matcher: "/store/customers/me/set-password",
      methods: ["POST"],
      middlewares: [authenticate("customer", ["bearer", "session"])],
    },
  ],
})
