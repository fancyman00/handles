import type {
  MoySkladAssortmentRow,
  MoySkladCurrentStockRow,
  MoySkladSkuField,
  WarehouseStock,
} from "./types"

const DEFAULT_BASE_URL = "https://api.moysklad.ru/api/remap/1.2"
const DEFAULT_TIMEOUT_MS = 10000

/**
 * MoySklad list responses often wrap results in `{ rows }`.
 */
type MoySkladListResponse<T> = {
  rows?: T[]
}

export class MoySkladClient {
  private readonly baseUrl: string
  private readonly token: string
  private readonly skuField: MoySkladSkuField
  private readonly timeoutMs: number

  constructor() {
    this.baseUrl = (process.env.MOYSKLAD_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, "")
    this.token = process.env.MOYSKLAD_TOKEN || ""
    this.skuField = parseSkuField(process.env.MOYSKLAD_SKU_FIELD)
    this.timeoutMs = Number(process.env.MOYSKLAD_TIMEOUT_MS || DEFAULT_TIMEOUT_MS)
  }

  async getStockBySku(sku: string): Promise<WarehouseStock | null> {
    if (!this.token) {
      throw new Error("MOYSKLAD_TOKEN is not configured")
    }

    const assortment = await this.findAssortment(sku)

    if (!assortment?.meta?.href) {
      return null
    }

    const assortmentId = extractAssortmentId(assortment.meta.href)

    if (!assortmentId) {
      throw new Error("Could not parse assortment UUID from MoySklad meta.href")
    }

    const metrics = await this.fetchCurrentStockMetrics(assortmentId)

    if (!metrics) {
      return null
    }

    const available =
      metrics.quantity ??
      metrics.freeStock ??
      Math.max(0, metrics.stock - metrics.reserve)

    return {
      sku,
      name: assortment.name || null,
      stock: metrics.stock,
      reserve: metrics.reserve,
      inTransit: metrics.inTransit,
      available,
      source: "moysklad",
      matchedBy: this.skuField,
    }
  }

  private async findAssortment(sku: string): Promise<MoySkladAssortmentRow | null> {
    const url = new URL(`${this.baseUrl}/entity/assortment`)

    url.searchParams.set("filter", `${this.skuField}=${sku}`)
    url.searchParams.set("limit", "1")

    const payload = await this.request<MoySkladListResponse<MoySkladAssortmentRow>>(
      url,
      "MoySklad assortment request failed"
    )

    return payload.rows?.[0] || null
  }

  private async fetchCurrentStockMetrics(
    assortmentId: string
  ): Promise<{
    stock: number
    reserve: number
    inTransit: number
    quantity?: number
    freeStock?: number
  } | null> {
    const stock = await this.fetchCurrentStockMetric(assortmentId, "stock")
    const reserve = await this.fetchCurrentStockMetric(assortmentId, "reserve")
    const inTransit = await this.fetchCurrentStockMetric(assortmentId, "inTransit")

    const quantity = await this.tryFetchCurrentStockMetric(assortmentId, "quantity")
    const freeStock = await this.tryFetchCurrentStockMetric(assortmentId, "freeStock")

    if (stock === null && reserve === null && inTransit === null) {
      return null
    }

    return {
      stock: stock ?? 0,
      reserve: reserve ?? 0,
      inTransit: inTransit ?? 0,
      quantity: quantity ?? undefined,
      freeStock: freeStock ?? undefined,
    }
  }

  private async tryFetchCurrentStockMetric(
    assortmentId: string,
    stockType: "quantity" | "freeStock"
  ): Promise<number | undefined> {
    try {
      const value = await this.fetchCurrentStockMetric(assortmentId, stockType)

      return value ?? undefined
    } catch {
      return undefined
    }
  }

  /**
   * "Краткий отчёт об остатках" — `/report/stock/all/current`.
   *
   * @see https://dev.moysklad.ru/doc/api/remap/1.2/reports/#otchety-otchet-ostatki-poluchit-kratkij-otchet-ob-ostatkah
   */
  private async fetchCurrentStockMetric(
    assortmentId: string,
    stockType: "stock" | "reserve" | "inTransit" | "quantity" | "freeStock"
  ): Promise<number | null> {
    const url = new URL(`${this.baseUrl}/report/stock/all/current`)

    url.searchParams.set("filter", `assortmentId=${assortmentId}`)
    url.searchParams.set("stockType", stockType)

    url.searchParams.append("include", "zeroLines")

    const payload = await this.request<unknown>(
      url,
      "MoySklad current stock request failed"
    )

    const rows = normalizeCurrentRows(payload)
    const row =
      rows.find((r) => r.assortmentId.toLowerCase() === assortmentId.toLowerCase()) ||
      rows[0]

    if (!row) {
      return null
    }

    return readStockTypeValue(row, stockType)
  }

  private async request<T>(url: URL, errorPrefix: string): Promise<T> {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs)

    try {
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${this.token}`,
          Accept: "application/json;charset=utf-8",
        },
        signal: controller.signal,
      })

      if (!response.ok) {
        const details = await response.text()
        throw new Error(`${errorPrefix}: ${response.status} ${details}`)
      }

      return (await response.json()) as T
    } finally {
      clearTimeout(timeout)
    }
  }
}

function parseSkuField(value?: string): MoySkladSkuField {
  if (value === "article" || value === "externalCode") {
    return value
  }

  return "code"
}

function extractAssortmentId(href: string) {
  const match =
    href.match(
      /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i
    ) ?? null

  return match?.[1] ?? null
}

function normalizeCurrentRows(payload: unknown): MoySkladCurrentStockRow[] {
  if (Array.isArray(payload)) {
    return payload as MoySkladCurrentStockRow[]
  }

  if (payload && typeof payload === "object" && "rows" in payload) {
    const rows = (payload as { rows?: unknown }).rows

    if (Array.isArray(rows)) {
      return rows as MoySkladCurrentStockRow[]
    }
  }

  return []
}

function readStockTypeValue(
  row: MoySkladCurrentStockRow,
  stockType: "stock" | "reserve" | "inTransit" | "quantity" | "freeStock"
) {
  const value = (row as Record<string, unknown>)[stockType]

  return typeof value === "number" && Number.isFinite(value) ? value : null
}
