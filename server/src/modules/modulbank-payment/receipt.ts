/**
 * 54-ФЗ receipt lines for Modulbank's `receipt_items`. The bank forwards them
 * to the cash register connected in its cabinet (the bank's own "Облачные
 * чеки"), so the site never talks to a fiscal service — it only describes the sale.
 */

export type ReceiptDefaults = {
  /** Taxation system: osn, usn_income, usn_income_outcome, esn, patent. */
  sno: string
  /** VAT rate: none, vat0, vat10, vat20, vat110, vat120. */
  vat: string
  /** Subject of the sale: commodity, service, payment, … */
  paymentObject: string
  /** Settlement method: full_prepayment, full_payment, … */
  paymentMethod: string
}

export type ReceiptItem = {
  name: string
  quantity: number
  price: number
  sno: string
  vat: string
  payment_object: string
  payment_method: string
}

export type SaleLine = {
  title: string
  quantity: number
  /** Line total after discounts, in roubles. */
  total: number
  /** Overrides the default subject, e.g. `service` for delivery. */
  paymentObject?: string
}

// The bank's own plugin trims to 64; 54-ФЗ allows 128, but 64 is what it is known to accept.
const NAME_LIMIT = 64

/**
 * Turn cart lines into receipt items that add up to `total` to the kopeck.
 * Discounts and rounding leave `sum(price × quantity)` a few kopecks off the
 * charged amount; the bank rejects such a receipt, so the remainder is folded
 * into a single-quantity line (splitting one off when there is none).
 */
export function buildReceiptItems(
  lines: SaleLine[],
  total: number,
  defaults: ReceiptDefaults
): ReceiptItem[] {
  const items: ReceiptItem[] = lines
    .filter((line) => line.total > 0 && line.quantity > 0 && line.title.trim())
    .map((line) => ({
      name: line.title.trim().slice(0, NAME_LIMIT),
      quantity: Math.round(line.quantity),
      price: round2(line.total / line.quantity),
      sno: defaults.sno,
      vat: defaults.vat,
      payment_object: line.paymentObject ?? defaults.paymentObject,
      payment_method: defaults.paymentMethod,
    }))
  if (!items.length) return []

  const target = round2(total)
  const current = round2(items.reduce((sum, item) => sum + item.price * item.quantity, 0))
  if (current !== target && current > 0) {
    const factor = target / current
    for (const item of items) item.price = round2(item.price * factor)
  }

  const diff = round2(target - items.reduce((sum, item) => sum + item.price * item.quantity, 0))
  if (Math.abs(diff) >= 0.005) {
    let single = items.findIndex((item) => item.quantity === 1)
    if (single === -1) {
      const source = items[0]
      const split: ReceiptItem = { ...source, quantity: 1 }
      source.quantity -= 1
      items.splice(1, 0, split)
      single = 1
    }
    items[single].price = round2(items[single].price + diff)
  }
  return items.filter((item) => item.price > 0)
}

export function receiptTotal(items: ReceiptItem[]) {
  return round2(items.reduce((sum, item) => sum + item.price * item.quantity, 0))
}

function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}
