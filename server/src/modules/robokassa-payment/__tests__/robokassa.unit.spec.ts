import { buildReceiptItems, receiptTotal } from "../receipt"
import {
  createRefundToken,
  hasValidResultSignature,
  paymentSignature,
  resultSignature,
} from "../signature"
import { isGenuineCallback } from "../service"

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
