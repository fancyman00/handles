export type MoySkladSkuField = "code" | "article" | "externalCode"

export type MoySkladAssortmentRow = {
  name?: string
  code?: string
  article?: string
  externalCode?: string
  meta?: {
    href?: string
    type?: string
  }
}

/**
 * Rows from MoySklad "current stock" (/report/stock/all/current etc.)
 * Exactly one numeric field besides assortmentId depends on requested stockType.
 */
export type MoySkladCurrentStockRow =
  | (Record<string, number | string | null | undefined> & { assortmentId: string })
  | MoySkladCurrentStockKnownRow

type MoySkladCurrentStockKnownRow =
  | { assortmentId: string; stock: number }
  | { assortmentId: string; reserve: number }
  | { assortmentId: string; inTransit: number }
  | { assortmentId: string; quantity: number }
  | { assortmentId: string; freeStock: number }

export type WarehouseStock = {
  sku: string
  name: string | null
  stock: number
  reserve: number
  inTransit: number
  available: number
  source: "moysklad"
  matchedBy: MoySkladSkuField
}
