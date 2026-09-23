export type ReceiptDefaults = {
  sno: string
  vat: string
  paymentObject: string
  paymentMethod: string
}

export type ReceiptItem = {
  name: string
  quantity: number
  sum: number
  tax: string
  payment_object: string
  payment_method: string
}

export type SaleLine = {
  title: string
  quantity: number
  total: number
  paymentObject?: string
}

const NAME_LIMIT = 128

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
      sum: round2(line.total / line.quantity),
      tax: defaults.vat,
      payment_object: line.paymentObject ?? defaults.paymentObject,
      payment_method: defaults.paymentMethod,
    }))
  if (!items.length) return []

  const target = round2(total)
  const current = receiptTotal(items)
  if (current !== target && current > 0) {
    const factor = target / current
    for (const item of items) item.sum = round2(item.sum * factor)
  }

  const diff = round2(target - receiptTotal(items))
  if (Math.abs(diff) >= 0.005) {
    let single = items.findIndex((item) => item.quantity === 1)
    if (single === -1) {
      const source = items[0]
      items.splice(1, 0, { ...source, quantity: 1 })
      source.quantity -= 1
      single = 1
    }
    items[single].sum = round2(items[single].sum + diff)
  }
  return items.filter((item) => item.sum > 0 && item.quantity > 0)
}

export function receiptTotal(items: ReceiptItem[]) {
  return round2(items.reduce((sum, item) => sum + item.sum * item.quantity, 0))
}

export function refundInvoiceItems(items: ReceiptItem[]) {
  return items.map((item) => ({
    Name: item.name,
    Quantity: item.quantity,
    Cost: item.sum,
    Tax: item.tax,
    PaymentMethod: item.payment_method,
    PaymentObject: item.payment_object,
  }))
}

function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}
