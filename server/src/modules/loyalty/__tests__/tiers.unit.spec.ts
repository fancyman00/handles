import { describeLoyalty } from "../lib"
import { loyaltyCode, nextTierFor, tierFor } from "../tiers"

describe("loyalty ladder", () => {
  it("gives nothing below the first step", () => {
    expect(tierFor(0)).toBeNull()
    expect(tierFor(49_999.99)).toBeNull()
  })

  it("opens each step at its threshold, inclusive", () => {
    expect(tierFor(50_000)?.percent).toBe(3)
    expect(tierFor(99_999)?.percent).toBe(3)
    expect(tierFor(100_000)?.percent).toBe(5)
    expect(tierFor(250_000)?.percent).toBe(10)
    expect(tierFor(500_000)?.percent).toBe(15)
    expect(tierFor(5_000_000)?.percent).toBe(15)
  })

  it("names the next step and the gap to it", () => {
    expect(nextTierFor(120_000)).toEqual({ threshold: 250_000, percent: 10 })
    expect(nextTierFor(500_000)).toBeNull()
    expect(describeLoyalty(120_000)).toMatchObject({
      spent: 120_000,
      percent: 5,
      next: { threshold: 250_000, percent: 10, remaining: 130_000 },
    })
    expect(describeLoyalty(600_000).next).toBeNull()
  })

  it("codes promotions by percent", () => {
    expect(loyaltyCode({ threshold: 100_000, percent: 5 })).toBe("LOYALTY-5")
  })
})
