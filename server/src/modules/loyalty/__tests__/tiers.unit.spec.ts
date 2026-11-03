import { describeLoyalty, paidTotalOf } from "../lib"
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

  it("counts every page of paid orders, net of refunds, and skips cancellations", async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      id: `order_${index}`,
      status: "completed",
      payment_collections: [{ captured_amount: 100, refunded_amount: 0 }],
    }))
    const graph = jest.fn()
      .mockResolvedValueOnce({ data: firstPage })
      .mockResolvedValueOnce({ data: [
        { id: "order_100", status: "completed", payment_collections: [
          { captured_amount: 50_000, refunded_amount: 5_000 },
        ] },
        { id: "order_101", status: "canceled", payment_collections: [
          { captured_amount: 100_000, refunded_amount: 0 },
        ] },
      ] })
    const container = { resolve: () => ({ graph }) } as any

    const spent = await paidTotalOf(container, "customer_1")

    expect(spent).toBe(55_000)
    expect(tierFor(spent)?.percent).toBe(3)
    expect(graph).toHaveBeenCalledTimes(2)
    expect(graph.mock.calls[1][0].pagination).toMatchObject({ skip: 100, take: 100 })
  })
})

describe("loyalty floor from an insert card", () => {
  it("grants the floor below the first step and points at the first raise", () => {
    expect(describeLoyalty(0, 3)).toMatchObject({
      percent: 3,
      next: { threshold: 100_000, percent: 5 },
    })
  })

  it("never lowers an earned tier", () => {
    expect(describeLoyalty(260_000, 3).percent).toBe(10)
  })
})
