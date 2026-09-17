import { buildReceiptItems, receiptTotal } from "../receipt"
import { hasValidSignature, modulbankSignature } from "../signature"
import { isGenuineCallback } from "../service"

const defaults = {
  sno: "usn_income",
  vat: "none",
  paymentObject: "commodity",
  paymentMethod: "full_prepayment",
}

describe("modulbankSignature", () => {
  it("matches the bank's reference algorithm (sorted key=base64, double sha1)", () => {
    // Vector computed independently from the algorithm in the official PHP SDK.
    const fields = { merchant: "m1", amount: "100.00", order_id: "o-1", salt: "abc", empty: "" }
    expect(modulbankSignature("secret", fields)).toBe("966e3f5b2d09a0268bba5b30401bfae1ffcac75e")
  })

  it("ignores the signature field itself and empty values", () => {
    const base = { merchant: "m1", amount: "1.00" }
    const signed = { ...base, signature: modulbankSignature("k", base), note: "" }
    expect(hasValidSignature("k", signed)).toBe(true)
    expect(hasValidSignature("k", { ...signed, amount: "2.00" })).toBe(false)
    expect(hasValidSignature("k", { ...base, signature: "nope" })).toBe(false)
  })
})

describe("isGenuineCallback", () => {
  const options = { merchant: "m1", secretKey: "k", testMode: true }
  const callback = (extra: Record<string, string>) => {
    const values = { merchant: "m1", testing: "1", state: "COMPLETE", order_id: "s1", ...extra }
    return { ...values, signature: modulbankSignature("k", values) }
  }

  it("accepts a signed callback from the right shop in the right mode", () => {
    expect(isGenuineCallback(options, callback({}))).toBe(true)
  })

  it("rejects another merchant, a live callback for a test shop, or a tampered body", () => {
    expect(isGenuineCallback(options, callback({ merchant: "other" }))).toBe(false)
    expect(isGenuineCallback(options, callback({ testing: "0" }))).toBe(false)
    expect(isGenuineCallback(options, { ...callback({}), state: "FAILED" })).toBe(false)
  })
})

describe("buildReceiptItems", () => {
  it("prices each line from its discounted total", () => {
    const items = buildReceiptItems(
      [
        { title: "Ручка А", quantity: 2, total: 3000 },
        { title: "Доставка", quantity: 1, total: 350, paymentObject: "service" },
      ],
      3350,
      defaults
    )
    expect(items).toEqual([
      expect.objectContaining({ name: "Ручка А", quantity: 2, price: 1500, payment_object: "commodity" }),
      expect.objectContaining({ name: "Доставка", quantity: 1, price: 350, payment_object: "service", vat: "none", sno: "usn_income" }),
    ])
    expect(receiptTotal(items)).toBe(3350)
  })

  it("absorbs kopeck rounding into a single-quantity line", () => {
    // 1000 / 3 = 333.33 → 999.99 for the pack, so 0.01 has to go somewhere.
    const items = buildReceiptItems(
      [
        { title: "Тройка", quantity: 3, total: 1000 },
        { title: "Одна", quantity: 1, total: 500 },
      ],
      1500,
      defaults
    )
    expect(receiptTotal(items)).toBe(1500)
    expect(items.find((item) => item.name === "Одна")?.price).toBe(500.01)
  })

  it("splits one unit off when every line has quantity > 1", () => {
    const items = buildReceiptItems([{ title: "Тройка", quantity: 3, total: 1000 }], 1000, defaults)
    expect(receiptTotal(items)).toBe(1000)
    expect(items.map((item) => item.quantity)).toEqual([2, 1])
  })

  it("rescales lines when a cart-level discount is not on the lines", () => {
    const items = buildReceiptItems([{ title: "А", quantity: 1, total: 200 }, { title: "Б", quantity: 1, total: 200 }], 300, defaults)
    expect(items.map((item) => item.price)).toEqual([150, 150])
  })

  it("drops free lines and returns nothing for an empty cart", () => {
    expect(buildReceiptItems([{ title: "Подарок", quantity: 1, total: 0 }], 0, defaults)).toEqual([])
  })
})
