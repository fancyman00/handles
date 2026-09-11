import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { seedStoreContext, authHeaders, StoreContext } from "./helpers/bootstrap"
import { registerCustomer } from "./helpers/customer"

jest.setTimeout(120000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let ctx: StoreContext

    /**
     * The export is NDJSON, but the test client parses a single-line body as
     * JSON — so normalize back to text before splitting on newlines.
     */
    const exportBody = (data: unknown): string =>
      typeof data === "string" ? data : JSON.stringify(data)

    const ask = (message: string, over: Record<string, unknown> = {}) =>
      api.post(
        "/store/support/threads",
        { message, ...over },
        { headers: ctx.headers }
      )

    beforeEach(async () => {
      ctx = await seedStoreContext(api, getContainer())
    })

    describe("Support chat", () => {
      it("lets a Guest ask, the Seller answer, and the Guest read the answer", async () => {
        const opened = await ask("Подойдёт ли ручка к фасаду 16 мм?", {
          email: "guest@example.com",
        })
        const { thread, visitor_key } = opened.data
        expect(thread.status).toBe("open")
        expect(visitor_key).toEqual(expect.any(String))

        // The Seller sees it in the inbox.
        const inbox = await api.get("/admin/support/threads?status=open", {
          headers: ctx.adminHeaders,
        })
        expect(inbox.data.threads.map((t: any) => t.id)).toContain(thread.id)
        expect(inbox.data.unread_count).toBeGreaterThan(0)

        const answered = await api.post(
          `/admin/support/threads/${thread.id}/messages`,
          { message: "Да, 16 мм — наш основной размер." },
          { headers: ctx.adminHeaders }
        )
        expect(answered.data.answers_question).toContain("16 мм")

        const polled = await api.get(
          `/store/support/threads/${thread.id}?key=${visitor_key}`,
          { headers: ctx.headers }
        )
        expect(polled.data.thread.status).toBe("answered")
        expect(polled.data.messages.map((m: any) => m.author)).toEqual([
          "visitor",
          "seller",
        ])

        // And the Guest can write again in the same thread.
        await api.post(
          `/store/support/threads/${thread.id}/messages`,
          { key: visitor_key, message: "Спасибо!" },
          { headers: ctx.headers }
        )
        const again = await api.get(
          `/store/support/threads/${thread.id}?key=${visitor_key}`,
          { headers: ctx.headers }
        )
        expect(again.data.messages).toHaveLength(3)
        expect(again.data.thread.status).toBe("open")
      })

      it("hides a thread from anyone without its key", async () => {
        const { data } = await ask("Какие покрытия есть?")

        await expect(
          api.get(`/store/support/threads/${data.thread.id}`, {
            headers: ctx.headers,
          })
        ).rejects.toThrow()

        await expect(
          api.get(`/store/support/threads/${data.thread.id}?key=wrong-key`, {
            headers: ctx.headers,
          })
        ).rejects.toThrow()

        // The key is handed out once, on creation, and never by a read.
        const polled = await api.get(
          `/store/support/threads/${data.thread.id}?key=${data.visitor_key}`,
          { headers: ctx.headers }
        )
        expect(polled.data.thread.visitor_key).toBeUndefined()
      })

      it("stamps a signed-in Customer on their thread", async () => {
        const customer = await registerCustomer(api, ctx)

        const { data } = await api.post(
          "/store/support/threads",
          { message: "Где мой заказ?" },
          { headers: authHeaders(ctx, customer.token) }
        )

        const seen = await api.get(`/admin/support/threads/${data.thread.id}`, {
          headers: ctx.adminHeaders,
        })
        expect(seen.data.thread.customer_id).toBe(customer.customerId)
      })

      it("asks for a captcha only on the first message, once it is configured", async () => {
        const opened = await ask("Вопрос без капчи")

        process.env.SUPPORT_CAPTCHA_SITE_KEY = "site-key"
        process.env.SUPPORT_CAPTCHA_SECRET = "secret"
        try {
          // A new thread now needs a token, and none is offered.
          await expect(ask("Вопрос уже с капчей")).rejects.toThrow()

          // The thread opened a moment ago is held by its key, so the buyer
          // keeps writing without solving anything.
          await api.post(
            `/store/support/threads/${opened.data.thread.id}/messages`,
            { key: opened.data.visitor_key, message: "И ещё один вопрос" },
            { headers: ctx.headers }
          )

          const config = await api.get("/store/support/config", {
            headers: ctx.headers,
          })
          expect(config.data.captcha).toEqual({
            enabled: true,
            provider: "yandex",
            site_key: "site-key",
          })
        } finally {
          delete process.env.SUPPORT_CAPTCHA_SITE_KEY
          delete process.env.SUPPORT_CAPTCHA_SECRET
        }

        const off = await api.get("/store/support/config", { headers: ctx.headers })
        expect(off.data.captcha).toEqual({ enabled: false })
      })

      it("refuses to write into a closed thread", async () => {
        const { data } = await ask("Есть ли самовывоз?")

        await api.post(
          `/admin/support/threads/${data.thread.id}`,
          { status: "closed" },
          { headers: ctx.adminHeaders }
        )

        await expect(
          api.post(
            `/store/support/threads/${data.thread.id}/messages`,
            { key: data.visitor_key, message: "ещё вопрос" },
            { headers: ctx.headers }
          )
        ).rejects.toThrow()
      })

      it("files a question/answer pair once and exports it as JSONL", async () => {
        const { data } = await ask("Из чего сделаны ручки?")

        const answered = await api.post(
          `/admin/support/threads/${data.thread.id}/messages`,
          { message: "Алюминиевый профиль со стенкой 1 мм." },
          { headers: ctx.adminHeaders }
        )
        const messageId = answered.data.message.id

        const filed = await api.post(
          "/admin/support/knowledge",
          {
            question: "Из чего сделаны ручки?",
            answer: "Алюминиевый профиль со стенкой 1 мм.",
            topic: "материалы",
            thread_id: data.thread.id,
            source_message_id: messageId,
          },
          { headers: ctx.adminHeaders }
        )
        expect(filed.data.knowledge_item.status).toBe("approved")

        // Filing the same Seller answer again must not double the dataset.
        const twice = await api.post(
          "/admin/support/knowledge",
          {
            question: "Из чего сделаны ручки?",
            answer: "Алюминиевый профиль со стенкой 1 мм.",
            source_message_id: messageId,
          },
          { headers: ctx.adminHeaders }
        )
        expect(twice.data.already_filed).toBe(true)
        expect(twice.data.knowledge_item.id).toBe(filed.data.knowledge_item.id)

        const list = await api.get("/admin/support/knowledge", {
          headers: ctx.adminHeaders,
        })
        expect(list.data.count).toBe(1)

        const exported = await api.get("/admin/support/knowledge/export", {
          headers: ctx.adminHeaders,
        })
        const lines = exportBody(exported.data).trim().split("\n")
        expect(lines).toHaveLength(1)
        const row = JSON.parse(lines[0])
        expect(row.messages.map((m: any) => m.role)).toEqual([
          "system",
          "user",
          "assistant",
        ])
        expect(row.messages[2].content).toContain("Алюминиевый профиль")
      })

      it("keeps a draft pair out of the export until it is approved", async () => {
        const created = await api.post(
          "/admin/support/knowledge",
          { question: "Вопрос", answer: "Ответ", status: "draft" },
          { headers: ctx.adminHeaders }
        )

        const empty = await api.get("/admin/support/knowledge/export", {
          headers: ctx.adminHeaders,
        })
        expect(exportBody(empty.data).trim()).toBe("")

        await api.post(
          `/admin/support/knowledge/${created.data.knowledge_item.id}`,
          { status: "approved", answer: "Уточнённый ответ" },
          { headers: ctx.adminHeaders }
        )

        const exported = await api.get("/admin/support/knowledge/export", {
          headers: ctx.adminHeaders,
        })
        expect(exportBody(exported.data)).toContain("Уточнённый ответ")
      })
    })
  },
})
