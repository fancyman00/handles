import { lookupForms, newCode, normalizeCardCode, normalizeCustomCode } from "../codes"

describe("bonus codes", () => {
  it("generates codes that survive their own normalization", () => {
    for (let i = 0; i < 200; i++) {
      const code = newCode()
      expect(code).toMatch(/^LN-[2-9A-Z]{4}-[2-9A-Z]{4}$/)
      expect(normalizeCardCode(code)).toBe(code)
    }
  })

  it("forgives case, spaces and dashes when a card code is retyped", () => {
    expect(normalizeCardCode(" ln 7k3q 9xwd ")).toBe("LN-7K3Q-9XWD")
    expect(lookupForms("LN7K3Q9XWD")).toContain("LN-7K3Q-9XWD")
  })

  it("accepts a Seller's own code in Latin or Cyrillic, rejects junk", () => {
    expect(normalizeCustomCode(" мебель-ivanov ")).toBe("МЕБЕЛЬ-IVANOV")
    expect(normalizeCustomCode("LONSO5")).toBe("LONSO5")
    expect(normalizeCustomCode("ab")).toBeNull()
    expect(normalizeCustomCode("a b$c")).toBeNull()
  })
})
