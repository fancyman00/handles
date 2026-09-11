import { captchaEnabled, verifyCaptcha } from "../captcha"

const container = {
  resolve: () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn() }),
} as any

const originalEnv = { ...process.env }
const originalFetch = global.fetch

function enable() {
  process.env.SUPPORT_CAPTCHA_SITE_KEY = "site-key"
  process.env.SUPPORT_CAPTCHA_SECRET = "secret"
}

function answerWith(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  const fetchMock = jest.fn().mockResolvedValue({
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => body,
  })
  global.fetch = fetchMock as any
  return fetchMock
}

afterEach(() => {
  process.env = { ...originalEnv }
  global.fetch = originalFetch
})

describe("SmartCaptcha verification", () => {
  it("is off, and passes everything, until both keys are configured", async () => {
    delete process.env.SUPPORT_CAPTCHA_SITE_KEY
    delete process.env.SUPPORT_CAPTCHA_SECRET
    expect(captchaEnabled()).toBe(false)
    expect(await verifyCaptcha(container, { token: null })).toEqual({ ok: true })

    // A site key without a secret would challenge the visitor and verify nothing.
    process.env.SUPPORT_CAPTCHA_SITE_KEY = "site-key"
    expect(captchaEnabled()).toBe(false)
  })

  it("refuses a missing token without asking Yandex", async () => {
    enable()
    const fetchMock = answerWith({ status: "ok" })

    expect(await verifyCaptcha(container, { token: "  " })).toEqual({
      ok: false,
      reason: "missing",
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("accepts a token Yandex calls ok, and sends the visitor's address along", async () => {
    enable()
    const fetchMock = answerWith({ status: "ok" })

    expect(
      await verifyCaptcha(container, { token: "good", ip: "203.0.113.7" })
    ).toEqual({ ok: true })

    const url = String(fetchMock.mock.calls[0][0])
    expect(url).toContain("token=good")
    expect(url).toContain("secret=secret")
    expect(url).toContain("ip=203.0.113.7")
  })

  it("refuses a token Yandex rejects", async () => {
    enable()
    answerWith({ status: "failed", message: "robot" })

    expect(await verifyCaptcha(container, { token: "bad" })).toEqual({
      ok: false,
      reason: "rejected",
    })
  })

  it("lets the question through when the captcha service itself fails", async () => {
    enable()
    global.fetch = jest.fn().mockRejectedValue(new Error("network down")) as any
    expect(await verifyCaptcha(container, { token: "any" })).toEqual({ ok: true })

    answerWith({}, { ok: false, status: 502 })
    expect(await verifyCaptcha(container, { token: "any" })).toEqual({ ok: true })
  })
})
