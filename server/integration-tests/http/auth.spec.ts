import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { seedStoreContext, authHeaders, StoreContext } from "./helpers/bootstrap"
import { registerCustomer, loginCustomer, uniqueEmail } from "./helpers/customer"

jest.setTimeout(120000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let ctx: StoreContext

    beforeEach(async () => {
      ctx = await seedStoreContext(api, getContainer())
    })

    describe("Password Customer register / sign-in / retrieve (#2)", () => {
      it("register yields a token and a retrievable store.customer", async () => {
        const email = uniqueEmail("reg")
        const customer = await registerCustomer(api, ctx, { email })
        expect(typeof customer.token).toEqual("string")

        const me = await api.get("/store/customers/me", {
          headers: authHeaders(ctx, customer.token),
        })
        expect(me.status).toEqual(200)
        expect(me.data.customer.email).toEqual(email)
      })

      it("signs in with the right password and refuses the wrong one", async () => {
        const { email } = await registerCustomer(api, ctx, {
          password: "correcthorse",
        })

        const ok = await api.post("/auth/customer/emailpass", {
          email,
          password: "correcthorse",
        })
        expect(ok.status).toEqual(200)
        expect(typeof ok.data.token).toEqual("string")

        await expect(
          api.post("/auth/customer/emailpass", { email, password: "wrong" })
        ).rejects.toMatchObject({ response: { status: 401 } })
      })

      it("refuses registering an email that already has an identity", async () => {
        const email = uniqueEmail("dupe")
        await registerCustomer(api, ctx, { email })

        await expect(
          api.post("/auth/customer/emailpass/register", {
            email,
            password: "secondpass2",
          })
        ).rejects.toMatchObject({
          response: { status: expect.any(Number) },
        })
      })

      it("lets a signed-in Customer edit name and phone (Cabinet profile)", async () => {
        const customer = await registerCustomer(api, ctx)

        const updated = await api.post(
          "/store/customers/me",
          { first_name: "Ivan", last_name: "Petrov", phone: "+79991234567" },
          { headers: authHeaders(ctx, customer.token) }
        )
        expect(updated.status).toEqual(200)
        expect(updated.data.customer.first_name).toEqual("Ivan")
        expect(updated.data.customer.phone).toEqual("+79991234567")
      })
    })
  },
})
