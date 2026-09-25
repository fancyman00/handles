import { buildReceiptItems, receiptTotal } from "../receipt"
import {
  createRefundToken,
  hasValidResultSignature,
  paymentSignature,
  resultSignature,
} from "../signature"
import RobokassaPaymentProviderService, { isGenuineCallback } from "../service"

const defaults = {
  sno: "usn_income",
  vat: "none",
  paymentObject: "commodity",
  paymentMethod: "full_payment",
}

describe("Robokassa signatures", () => {
  it("builds MD5 payment signatures with sorted Shp fields", () => {
    expect(
      paymentSignature("md5", "demo", "8.96", "12345", ["receipt"], "password_1", {
        Shp_item: "digital",
      })
    ).toBe("19b8f43dbf20af4c36264f1c9039719f")
  })

  it("validates ResultURL case-insensitively and rejects tampering", () => {
    const values = { OutSum: "100.000000", InvId: "450009", Shp_session: "pay_1" }
    const signed = {
      ...values,
      SignatureValue: resultSignature("sha256", "secret", values).toUpperCase(),
    }
    expect(hasValidResultSignature("sha256", "secret", signed)).toBe(true)
    expect(isGenuineCallback({ hashAlgorithm: "sha256", password2: "secret" }, signed)).toBe(true)
    expect(hasValidResultSignature("sha256", "secret", { ...signed, OutSum: "101" })).toBe(false)
  })

  it("creates a compact HS256 token for Refund API", () => {
    const token = createRefundToken("password3", { OpKey: "key", RefundSum: 10 })
    const [header, payload, signature] = token.split(".")
    expect(JSON.parse(Buffer.from(header, "base64url").toString())).toEqual({ alg: "HS256", typ: "JWT" })
    expect(JSON.parse(Buffer.from(payload, "base64url").toString())).toEqual({ OpKey: "key", RefundSum: 10 })
    expect(signature).toMatch(/^[A-Za-z0-9_-]+$/)
  })
})

describe("Robokassa payment reconciliation", () => {
  const options = {
    paymentUrl: "https://auth.robokassa.ru/Merchant/Index.aspx",
    opStateUrl: "https://auth.robokassa.ru/Merchant/WebService/Service.asmx/OpStateExt",
    refundUrl: "https://services.robokassa.ru/RefundService/Refund/Create",
    merchantLogin: "merchant",
    password1: "password-1",
    password2: "password-2",
    password3: "password-3",
    hashAlgorithm: "md5" as const,
    testMode: false,
    storefrontUrl: "https://shop.example.com",
    timeoutMs: 1000,
    receipt: defaults,
  }

  afterEach(() => jest.restoreAllMocks())

  it("sends Refund API JWT with the JSON media type accepted by Robokassa", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({ success: true, requestId: "refund-request" }),
    } as Response)
    const provider = new RobokassaPaymentProviderService({}, options)

    await provider.refundPayment({
      amount: 205,
      data: {
        robokassa_invoice_id: "12345",
        robokassa_op_key: "operation-key",
        items: [{ title: "Ручка", quantity: 1, total: 205 }],
      },
    } as any)

    expect(fetchMock).toHaveBeenCalledWith(
      options.refundUrl,
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
      })
    )
    const request = fetchMock.mock.calls[0][1] as RequestInit
    expect(JSON.parse(String(request.body))).toMatch(
      /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/
    )
  })

  it("authorizes a paid operation when ResultURL was not delivered", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      text: async () => `
        <OperationStateResponse>
          <Result><Code>0</Code></Result>
          <State><Code>100</Code></State>
          <Info><OutSum>205.000000</OutSum><OpKey>operation-key</OpKey></Info>
        </OperationStateResponse>`,
    } as Response)
    const provider = new RobokassaPaymentProviderService({}, options)

    const result = await provider.authorizePayment({
      data: {
        robokassa_invoice_id: "12345",
        robokassa_amount: "205.00",
        robokassa_state: "PENDING",
      },
    } as any)

    expect(result.status).toBe("captured")
    expect(result.data).toMatchObject({
      robokassa_state: "COMPLETE",
      robokassa_op_key: "operation-key",
    })
  })

  it("does not authorize a paid operation with a different amount", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      text: async () => `
        <OperationStateResponse>
          <Result><Code>0</Code></Result>
          <State><Code>100</Code></State>
          <Info><OutSum>204.000000</OutSum><OpKey>operation-key</OpKey></Info>
        </OperationStateResponse>`,
    } as Response)
    const provider = new RobokassaPaymentProviderService({}, options)

    const result = await provider.authorizePayment({
      data: {
        robokassa_invoice_id: "12345",
        robokassa_amount: "205.00",
        robokassa_state: "PENDING",
      },
    } as any)

    expect(result.status).toBe("pending")
    expect(result.data).toMatchObject({ robokassa_state: "PENDING" })
  })
})

describe("buildReceiptItems", () => {
  it("prices discounted lines and preserves fiscal attributes", () => {
    const items = buildReceiptItems(
      [
        { title: "Ручка А", quantity: 2, total: 3000 },
        { title: "Доставка", quantity: 1, total: 350, paymentObject: "service" },
      ],
      3350,
      defaults
    )
    expect(items).toEqual([
      expect.objectContaining({ name: "Ручка А", quantity: 2, sum: 1500, payment_object: "commodity" }),
      expect.objectContaining({ name: "Доставка", quantity: 1, sum: 350, payment_object: "service", tax: "none" }),
    ])
    expect(receiptTotal(items)).toBe(3350)
  })

  it("absorbs kopeck rounding into a single-quantity line", () => {
    const items = buildReceiptItems(
      [
        { title: "Тройка", quantity: 3, total: 1000 },
        { title: "Одна", quantity: 1, total: 500 },
      ],
      1500,
      defaults
    )
    expect(receiptTotal(items)).toBe(1500)
    expect(items.find((item) => item.name === "Одна")?.sum).toBe(500.01)
  })

  it("splits one unit off when every line has quantity > 1", () => {
    const items = buildReceiptItems([{ title: "Тройка", quantity: 3, total: 1000 }], 1000, defaults)
    expect(receiptTotal(items)).toBe(1000)
    expect(items.map((item) => item.quantity)).toEqual([2, 1])
  })
})
