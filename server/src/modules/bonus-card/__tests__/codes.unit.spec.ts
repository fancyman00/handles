import { newCode, normalizeCode } from "../codes"

describe("insert card codes", () => {
  it("generates codes that survive their own normalization", () => {
    for (let i = 0; i < 200; i++) {
      const code = newCode()
      expect(code).toMatch(/^LN-[2-9A-Z]{4}-[2-9A-Z]{4}$/)
      expect(normalizeCode(code)).toBe(code)
    }
  })

  it("forgives case, spaces and dashes when retyped from the card", () => {
    expect(normalizeCode(" ln 7k3q 9xwd ")).toBe("LN-7K3Q-9XWD")
    expect(normalizeCode("LN7K3Q9XWD")).toBe("LN-7K3Q-9XWD")
  })

  it("rejects ordinary promo codes and look-alike characters", () => {
    expect(normalizeCode("SALE10")).toBeNull()
    expect(normalizeCode("LN-7K3Q-9XW0")).toBeNull()
    expect(normalizeCode("LN-7K3Q-9XW")).toBeNull()
  })
})
