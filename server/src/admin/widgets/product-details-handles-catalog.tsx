import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Button, Container, Heading, Input, Label, Text, Textarea } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import React, { useEffect, useMemo, useRef, useState } from "react"

import { sdk } from "../lib/sdk"

import {
  DEFAULT_COLOR_SIZE_PRICES_RUB,
  DEFAULT_HANDLES_COLORS,
  DEFAULT_HANDLES_SIZES_MM,
  type HandlesColorDef,
} from "../../modules/handles-catalog/constants"
import {
  parseCatalogConfig,
  serializeColors,
  serializeColorSizePrices,
  serializeSizePrices,
  serializeSizes,
  type ColorSizePrices,
  type HandlesCatalogConfig,
} from "../../modules/handles-catalog/parse-config"
import type { VariantPricesResult } from "../../modules/handles-catalog/variant-prices"

const SHAPES = [
  ["architectural-bar", "Прямая ручка"],
  ["arc-bow", "Дуговая ручка"],
  ["knurled-cylinder", "Цилиндр с насечкой"],
  ["sphere-knob", "Круглая кнопка"],
  ["teardrop-pull", "Капля"],
  ["ribbed-finger-pull", "Рифлёная"],
  ["carved-nub", "Фигурная кнопка"],
] as const

const FINISHES = [
  "matte-black",
  "matte-black-premium",
  "matte-white",
  "matte-gold",
  "brushed-silver",
  "brass",
  "bronze",
  "copper",
  "oxide",
  "rust",
  "bone",
] as const

type DetailsForm = {
  title: string
  description: string
  weight: string
  shape: string
  finish: string
  collection: string
  designer: string
  year: string
  madeIn: string
  leadDays: string
  edition: string
  length: string
  width: string
  projection: string
  materials: string
  tags: string
  manifestoQuote: string
  featured: boolean
}

const read = (metadata: HttpTypes.AdminProduct["metadata"], key: string) => {
  const value = metadata?.[key]
  return value == null ? "" : String(value)
}

function readDetails(product: HttpTypes.AdminProduct): DetailsForm {
  const metadata = product.metadata
  let dimensions = { length: 96, width: 16, projection: 30 }
  try {
    dimensions = { ...dimensions, ...JSON.parse(read(metadata, "handles_dimensions")) }
  } catch {
    // Keep practical defaults for products created outside this widget.
  }

  let materials = read(metadata, "handles_materials")
  try {
    const parsed = JSON.parse(materials)
    if (Array.isArray(parsed)) materials = parsed.join("\n")
  } catch {
    // Plain text is accepted as well.
  }

  return {
    title: product.title ?? "",
    description: product.description ?? "",
    weight: product.weight == null ? "" : String(product.weight),
    shape: read(metadata, "handles_shape") || "architectural-bar",
    finish: read(metadata, "handles_finish") || "brass",
    collection: read(metadata, "handles_collection"),
    designer: read(metadata, "handles_designer"),
    year: read(metadata, "handles_year") || String(new Date().getFullYear()),
    madeIn: read(metadata, "handles_made_in"),
    leadDays: read(metadata, "handles_lead_days") || "7",
    edition: read(metadata, "handles_edition"),
    length: String(dimensions.length),
    width: String(dimensions.width),
    projection: String(dimensions.projection),
    materials,
    tags: read(metadata, "handles_tags"),
    manifestoQuote: read(metadata, "handles_manifesto_quote"),
    featured: ["1", "true", "yes"].includes(
      read(metadata, "handles_feature").toLowerCase()
    ),
  }
}

const backendUrl = () => import.meta.env.VITE_BACKEND_URL?.replace(/\/$/, "") || ""

/** Photos are matched to finishes by upload file name, so the mapping survives
 *  the storefront rewriting the host part of the URL. */
const photoKey = (url: string) => {
  const marker = "/static/uploads/"
  const at = url.indexOf(marker)
  return at < 0 ? url : url.slice(at + marker.length).split(/[?#]/, 1)[0]
}

function readPhotoFinishes(metadata: HttpTypes.AdminProduct["metadata"]): Record<string, string> {
  try {
    const parsed = JSON.parse(read(metadata, "handles_photo_finishes") || "{}")
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {}
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>)
        .filter(([, value]) => typeof value === "string" && value)
        .map(([key, value]) => [key, String(value)])
    )
  } catch {
    return {}
  }
}

const PRICES_QUERY_KEY = "handles-variant-prices"

/**
 * Grid cells start from the price each variant actually sells for, so a
 * price changed on the standard Medusa variant screen shows up here too
 * (and is not silently reverted by the next save). Metadata fills the gaps.
 */
function buildPriceGrid(
  config: HandlesCatalogConfig,
  live: VariantPricesResult | undefined
): Record<string, Record<string, string>> {
  const liveByCell = new Map<string, number>()
  for (const row of live?.variants ?? []) {
    if (row.colorId && row.sizeMm && row.amount != null) {
      liveByCell.set(`${row.colorId}:${row.sizeMm}`, row.amount)
    }
  }
  return Object.fromEntries(
    config.colors.map((color) => [
      color.id,
      Object.fromEntries(
        config.sizesMm.map((size) => [
          String(size),
          String(
            liveByCell.get(`${color.id}:${size}`) ??
              config.colorSizePricesMajor[color.id]?.[String(size)] ??
              config.sizePricesMajor[String(size)] ??
              config.basePriceMajor
          ),
        ])
      ),
    ])
  )
}

function buildSizePrices(config: HandlesCatalogConfig): Record<string, string> {
  return Object.fromEntries(
    config.sizesMm.map((size) => [
      String(size),
      String(config.sizePricesMajor[String(size)] ?? config.basePriceMajor),
    ])
  )
}

const ProductHandlesCatalogWidget = ({
  data: product,
}: DetailWidgetProps<HttpTypes.AdminProduct>) => {
  const queryClient = useQueryClient()

  // The product detail page loads the product without variants, so current
  // prices and the variant count come from our own endpoint.
  const { data: livePrices, isError: livePricesFailed } = useQuery({
    queryKey: [PRICES_QUERY_KEY, product.id],
    queryFn: async () => {
      const response = await fetch(
        `${backendUrl()}/admin/handles/products/${product.id}/prices`,
        { credentials: "include" }
      )
      if (!response.ok) throw new Error("Не удалось загрузить текущие цены.")
      return (await response.json()) as VariantPricesResult
    },
  })

  const initial = useMemo(
    () => parseCatalogConfig(product.metadata ?? {}, product.handle ?? "HANDLE"),
    [product.id, product.metadata, product.handle]
  )

  const [colors, setColorsRaw] = useState<HandlesColorDef[]>(initial.colors)
  const [sizes, setSizesRaw] = useState(initial.sizesMm.join(", "))
  const [basePrice, setBasePriceRaw] = useState(String(initial.basePriceMajor))
  const [sizePrices, setSizePricesRaw] = useState<Record<string, string>>(() =>
    buildSizePrices(initial)
  )
  const [colorSizePrices, setColorSizePricesRaw] = useState<
    Record<string, Record<string, string>>
  >(() => buildPriceGrid(initial, livePrices))
  const [skuPrefix, setSkuPrefixRaw] = useState(initial.skuPrefix)
  const [details, setDetailsRaw] = useState<DetailsForm>(() => readDetails(product))
  const [photos, setPhotosRaw] = useState<string[]>(
    () => product.images?.map((image) => image.url).filter(Boolean) ?? []
  )
  const [photoFinishes, setPhotoFinishesRaw] = useState<Record<string, string>>(() =>
    readPhotoFinishes(product.metadata)
  )
  const [uploading, setUploading] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Unsaved edits must survive the product query refetching in the background
  // (otherwise typed prices vanish before the seller presses save).
  const dirty = useRef(false)
  const touch =
    <T,>(set: React.Dispatch<React.SetStateAction<T>>) =>
    (value: React.SetStateAction<T>) => {
      dirty.current = true
      set(value)
    }
  const setColors = touch(setColorsRaw)
  const setSizes = touch(setSizesRaw)
  const setBasePrice = touch(setBasePriceRaw)
  const setSizePrices = touch(setSizePricesRaw)
  const setColorSizePrices = touch(setColorSizePricesRaw)
  const setSkuPrefix = touch(setSkuPrefixRaw)
  const setDetails = touch(setDetailsRaw)
  const setPhotos = touch(setPhotosRaw)
  const setPhotoFinishes = touch(setPhotoFinishesRaw)

  const serverState = JSON.stringify([
    product.id,
    product.handle,
    product.title,
    product.description,
    product.weight,
    product.metadata,
    product.images?.map((image) => image.url),
    livePrices,
  ])

  useEffect(() => {
    if (dirty.current) return
    const config = parseCatalogConfig(product.metadata ?? {}, product.handle ?? "HANDLE")
    setColorsRaw(config.colors)
    setSizesRaw(config.sizesMm.join(", "))
    setBasePriceRaw(String(config.basePriceMajor))
    setSizePricesRaw(buildSizePrices(config))
    setColorSizePricesRaw(buildPriceGrid(config, livePrices))
    setSkuPrefixRaw(config.skuPrefix)
    setDetailsRaw(readDetails(product))
    setPhotosRaw(product.images?.map((image) => image.url).filter(Boolean) ?? [])
    setPhotoFinishesRaw(readPhotoFinishes(product.metadata))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverState])

  const parsedSizes = useMemo(
    () =>
      Array.from(
        new Set(
          sizes
            .split(/[,;\s]+/)
            .map(Number)
            .filter((value) => Number.isFinite(value) && value > 0)
            .map(Math.round)
        )
      ),
    [sizes]
  )

  const { mutateAsync: saveAndSync, isPending } = useMutation({
    mutationFn: async () => {
      setError(null)
      setMessage(null)

      const price = Number(basePrice)
      const parsedSizePrices = Object.fromEntries(
        parsedSizes.map((size) => [String(size), Number(sizePrices[String(size)] ?? price)])
      )
      const parsedColorSizePrices: ColorSizePrices = Object.fromEntries(
        colors.map((color) => {
          const colorId = color.id.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-")
          return [
            colorId,
            Object.fromEntries(
              parsedSizes.map((size) => [
                String(size),
                Number(
                  colorSizePrices[color.id]?.[String(size)] ??
                    sizePrices[String(size)] ??
                    price
                ),
              ])
            ),
          ]
        })
      )
      if (!details.title.trim()) throw new Error("Укажите название товара.")
      if (!Number.isFinite(price) || price <= 0) throw new Error("Укажите цену больше нуля.")
      if (!colors.length || colors.some((color) => !color.id.trim() || !color.label.trim())) {
        throw new Error("У каждого покрытия должны быть код и название.")
      }
      if (!parsedSizes.length) throw new Error("Добавьте хотя бы один размер.")
      if (
        Object.values(parsedColorSizePrices).some((row) =>
          Object.values(row).some((value) => !Number.isFinite(value) || value <= 0)
        )
      ) {
        throw new Error("Укажите корректную цену для каждого покрытия и размера.")
      }

      await sdk.admin.product.update(product.id, {
        title: details.title.trim(),
        description: details.description.trim() || null,
        weight: details.weight ? Number(details.weight) : null,
        images: photos.map((url) => ({ url })),
        thumbnail: photos[0] ?? null,
      })

      const response = await fetch(
        `${backendUrl()}/admin/handles/products/${product.id}/sync-variants`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            colorsJson: serializeColors(
              colors.map((color) => ({
                id: color.id.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-"),
                label: color.label.trim(),
                ...(color.textureUrl ? { textureUrl: color.textureUrl } : {}),
                ...(color.modelUrl ? { modelUrl: color.modelUrl } : {}),
              }))
            ),
            sizesJson: serializeSizes(parsedSizes),
            basePriceMajor: price,
            sizePricesJson: serializeSizePrices(parsedSizePrices),
            colorSizePricesJson: serializeColorSizePrices(parsedColorSizePrices),
            skuPrefix: skuPrefix.trim().toUpperCase(),
            metadata: {
              handles_shape: details.shape,
              handles_finish: details.finish,
              handles_collection: details.collection,
              handles_designer: details.designer,
              handles_year: details.year,
              handles_made_in: details.madeIn,
              handles_lead_days: details.leadDays,
              handles_edition: details.edition,
              handles_dimensions: JSON.stringify({
                length: Number(details.length) || 0,
                width: Number(details.width) || 0,
                projection: Number(details.projection) || 0,
              }),
              handles_materials: JSON.stringify(
                details.materials.split(/\n|,/).map((value) => value.trim()).filter(Boolean)
              ),
              handles_tags: details.tags,
              handles_manifesto_quote: details.manifestoQuote,
              handles_feature: details.featured ? "true" : "false",
              handles_photo_finishes: JSON.stringify(
                Object.fromEntries(
                  photos
                    .map((url) => [photoKey(url), photoFinishes[photoKey(url)]] as const)
                    .filter(([, colorId]) => colorId && colors.some((c) => c.id === colorId))
                )
              ),
            },
          }),
        }
      )

      const payload = (await response.json()) as {
        result?: { created: number; updated: number; deleted: number; total: number }
        message?: string
      }
      if (!response.ok) throw new Error(payload.message ?? "Не удалось сохранить товар.")
      dirty.current = false
      // Medusa's own product and variant queries, plus our price grid, so the
      // page below reflects the new prices without a reload.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["product_variants"] }),
        queryClient.invalidateQueries({ queryKey: [PRICES_QUERY_KEY, product.id] }),
      ])
      return payload.result
    },
    onSuccess: (result) => {
      setMessage(
        result
          ? `Товар сохранён: ${result.total} вариантов (+${result.created} / обновлено ${result.updated} / удалено ${result.deleted}).`
          : "Товар сохранён."
      )
    },
    onError: (reason) => {
      setError(reason instanceof Error ? reason.message : "Не удалось сохранить товар.")
    },
  })

  const updateDetail = <K extends keyof DetailsForm>(key: K, value: DetailsForm[K]) => {
    setDetails((current) => ({ ...current, [key]: value }))
  }

  const updateColor = (index: number, patch: Partial<HandlesColorDef>) => {
    setColors((current) =>
      current.map((color, colorIndex) =>
        colorIndex === index ? { ...color, ...patch } : color
      )
    )
  }

  const upload = async (files: File[]) => {
    if (!files.length) return []
    const result = await sdk.admin.upload.create({ files })
    return (result.files ?? []).map((file) => file.url).filter(Boolean)
  }

  const addPhotos = async (files: File[]) => {
    setUploading("photos")
    setError(null)
    try {
      const urls = await upload(files)
      setPhotos((current) => [...current, ...urls])
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось загрузить фото.")
    } finally {
      setUploading(null)
    }
  }

  const setColorTexture = async (index: number, file?: File) => {
    if (!file) return
    setUploading(`texture-${index}`)
    setError(null)
    try {
      const [url] = await upload([file])
      if (url) updateColor(index, { textureUrl: url })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось загрузить текстуру.")
    } finally {
      setUploading(null)
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-col gap-1 px-6 py-4">
        <Heading level="h2">Карточка ручки</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Характеристики и варианты редактируются здесь. Остатки пока не учитываются.
        </Text>
      </div>

      <div className="grid grid-cols-2 gap-4 px-6 py-5">
        <div className="col-span-2"><Label>Название товара</Label><div className="mt-1"><Input value={details.title} onChange={(event) => updateDetail("title", event.target.value)} /></div></div>
        <div className="col-span-2"><Label>Описание для покупателя</Label><Textarea className="mt-1" rows={3} value={details.description} onChange={(event) => updateDetail("description", event.target.value)} /></div>
        <Field label="Форма">
          <select className="bg-ui-bg-field border-ui-border-base h-8 w-full rounded-md border px-2 text-sm" value={details.shape} onChange={(event) => updateDetail("shape", event.target.value)}>
            {SHAPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        <Field label="Основное покрытие">
          <select className="bg-ui-bg-field border-ui-border-base h-8 w-full rounded-md border px-2 text-sm" value={details.finish} onChange={(event) => updateDetail("finish", event.target.value)}>
            {FINISHES.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </Field>
        <Field label="Коллекция"><Input value={details.collection} onChange={(event) => updateDetail("collection", event.target.value)} /></Field>
        <Field label="Дизайнер"><Input value={details.designer} onChange={(event) => updateDetail("designer", event.target.value)} /></Field>
        <Field label="Год"><Input type="number" value={details.year} onChange={(event) => updateDetail("year", event.target.value)} /></Field>
        <Field label="Срок изготовления, дней"><Input type="number" min={0} value={details.leadDays} onChange={(event) => updateDetail("leadDays", event.target.value)} /></Field>
        <Field label="Вес одной ручки, г"><Input type="number" min={0} value={details.weight} onChange={(event) => updateDetail("weight", event.target.value)} /></Field>
        <Field label="Производство"><Input value={details.madeIn} onChange={(event) => updateDetail("madeIn", event.target.value)} /></Field>
        <Field label="Тираж / серия"><Input value={details.edition} onChange={(event) => updateDetail("edition", event.target.value)} /></Field>

        <div className="col-span-2">
          <Label>Габариты, мм</Label>
          <div className="mt-1 grid grid-cols-3 gap-2">
            <Input aria-label="Длина" type="number" min={0} placeholder="Длина" value={details.length} onChange={(event) => updateDetail("length", event.target.value)} />
            <Input aria-label="Ширина" type="number" min={0} placeholder="Ширина" value={details.width} onChange={(event) => updateDetail("width", event.target.value)} />
            <Input aria-label="Вылет" type="number" min={0} placeholder="Вылет" value={details.projection} onChange={(event) => updateDetail("projection", event.target.value)} />
          </div>
        </div>
        <div className="col-span-2"><Label>Материалы — по одному в строке</Label><Textarea rows={3} value={details.materials} onChange={(event) => updateDetail("materials", event.target.value)} /></div>
        <div className="col-span-2"><Label>Теги через запятую</Label><Input value={details.tags} onChange={(event) => updateDetail("tags", event.target.value)} /></div>
        <div className="col-span-2"><Label>Короткая цитата / манифест</Label><Textarea rows={2} value={details.manifestoQuote} onChange={(event) => updateDetail("manifestoQuote", event.target.value)} /></div>
        <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={details.featured} onChange={(event) => updateDetail("featured", event.target.checked)} /> Показывать среди избранных</label>
      </div>

      <div className="flex flex-col gap-4 px-6 py-5">
        <div>
          <Heading level="h3">Покрытия и размеры</Heading>
          <Text size="small" className="text-ui-fg-subtle mt-1">Из сочетаний покрытий и размеров автоматически создаются варианты и SKU.</Text>
        </div>

        <div className="space-y-3">
          {colors.map((color, index) => (
            <div key={`${index}-${color.id}`} className="border-ui-border-base rounded-md border p-3">
              <div className="grid grid-cols-[1fr_1.5fr_auto] gap-2">
                <Input aria-label="Код покрытия" value={color.id} placeholder="brass" onChange={(event) => updateColor(index, { id: event.target.value })} />
                <Input aria-label="Название покрытия" value={color.label} placeholder="Латунь" onChange={(event) => updateColor(index, { label: event.target.value })} />
                <Button type="button" variant="secondary" size="small" onClick={() => setColors((current) => current.filter((_, colorIndex) => colorIndex !== index))}>Удалить</Button>
              </div>
              <div className="mt-3 flex items-center gap-3">
                {color.textureUrl ? <img src={color.textureUrl} alt="" className="h-12 w-12 rounded-md object-cover" /> : <div className="bg-ui-bg-subtle text-ui-fg-muted flex h-12 w-12 items-center justify-center rounded-md text-xs">Нет</div>}
                <label className="border-ui-border-base hover:bg-ui-bg-subtle cursor-pointer rounded-md border px-3 py-2 text-sm">
                  {uploading === `texture-${index}` ? "Загрузка…" : "Выбрать текстуру"}
                  <input className="hidden" type="file" accept="image/jpeg,image/png,image/webp" disabled={Boolean(uploading)} onChange={(event) => { void setColorTexture(index, event.target.files?.[0]); event.target.value = "" }} />
                </label>
                {color.textureUrl ? <Button type="button" variant="transparent" size="small" onClick={() => updateColor(index, { textureUrl: undefined })}>Убрать текстуру</Button> : null}
              </div>
            </div>
          ))}
          <Button type="button" variant="secondary" size="small" onClick={() => setColors((current) => [...current, { id: "", label: "" }])}>+ Покрытие</Button>
        </div>

        <div className="border-ui-border-base border-t pt-5">
          <Heading level="h3">Фотокарточки товара</Heading>
          <Text size="small" className="text-ui-fg-subtle mt-1">Первая фотография станет обложкой. Порядок можно менять стрелками. Укажите под фото, какое покрытие на нём: такое фото покажется в каталоге и на странице товара только для этого покрытия; фото без покрытия видны для всех.</Text>
          <div className="mt-3 grid grid-cols-4 gap-3">
            {photos.map((url, index) => (
              <div key={`${url}-${index}`} className="border-ui-border-base overflow-hidden rounded-md border">
                <img src={url} alt={`Фото ${index + 1}`} className="aspect-square w-full object-cover" />
                <div className="flex items-center justify-between p-1">
                  <button type="button" disabled={index === 0} onClick={() => setPhotos((current) => { const next = [...current]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; return next })} className="px-2 disabled:opacity-30">←</button>
                  <button type="button" onClick={() => setPhotos((current) => current.filter((_, photoIndex) => photoIndex !== index))} className="text-ui-fg-error px-2">×</button>
                  <button type="button" disabled={index === photos.length - 1} onClick={() => setPhotos((current) => { const next = [...current]; [next[index], next[index + 1]] = [next[index + 1], next[index]]; return next })} className="px-2 disabled:opacity-30">→</button>
                </div>
                <select
                  aria-label="Покрытие на фото"
                  className="bg-ui-bg-field border-ui-border-base h-7 w-full border-t px-1 text-xs"
                  value={photoFinishes[photoKey(url)] ?? ""}
                  onChange={(event) => {
                    const colorId = event.target.value
                    setPhotoFinishes((current) => {
                      const next = { ...current }
                      if (colorId) next[photoKey(url)] = colorId
                      else delete next[photoKey(url)]
                      return next
                    })
                  }}
                >
                  <option value="">Все покрытия</option>
                  {colors.filter((color) => color.id).map((color) => (
                    <option key={color.id} value={color.id}>{color.label || color.id}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <label className="border-ui-border-base hover:bg-ui-bg-subtle mt-3 inline-flex cursor-pointer rounded-md border px-3 py-2 text-sm">
            {uploading === "photos" ? "Загрузка…" : "+ Добавить фотографии"}
            <input className="hidden" type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={Boolean(uploading)} onChange={(event) => { void addPhotos(Array.from(event.target.files ?? [])); event.target.value = "" }} />
          </label>
        </div>

        <Field label="Длины ручки, мм — через запятую"><Input value={sizes} onChange={(event) => setSizes(event.target.value)} placeholder="146, 196, 296, 396" /></Field>
        <Text size="small" className="text-ui-fg-subtle">
          Крепление по длине (метаданные <code>handles_mounting</code>): 146→128, 196→160, 296→256, 396→320, 496→416, 596→512+центр, 800→каждые 384, 1000→каждые 480, 1180→каждые 380. Сохраняется автоматически.
        </Text>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Префикс SKU"><Input value={skuPrefix} onChange={(event) => setSkuPrefix(event.target.value)} placeholder="MERIDIAN" /></Field>
          <Field label="Цена по умолчанию"><Input type="number" min={0.01} step="0.01" value={basePrice} onChange={(event) => setBasePrice(event.target.value)} /></Field>
        </div>

        <div className="border-ui-border-base rounded-md border p-3">
          <Label>Цены: покрытие × длина</Label>
          <Text size="small" className="text-ui-fg-subtle mt-1">
            Каждая ячейка — текущая цена варианта (покрытие + размер){livePrices ? `, ${livePrices.currency.toUpperCase()}` : ""}. Измените нужные ячейки и нажмите «Сохранить и обновить варианты» — цены на сайте обновятся сразу.
          </Text>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr>
                  <th className="border-ui-border-base border-b px-2 py-1 font-medium">Размер</th>
                  {colors.map((color) => (
                    <th key={color.id} className="border-ui-border-base border-b px-2 py-1 font-medium">
                      {color.label || color.id}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {parsedSizes.map((size) => (
                  <tr key={size}>
                    <td className="border-ui-border-base border-b px-2 py-1 whitespace-nowrap">{size} мм</td>
                    {colors.map((color) => (
                      <td key={`${color.id}-${size}`} className="border-ui-border-base border-b px-1 py-1">
                        <Input
                          type="number"
                          min={0.01}
                          step="0.01"
                          value={
                            colorSizePrices[color.id]?.[String(size)] ??
                            sizePrices[String(size)] ??
                            basePrice
                          }
                          onChange={(event) =>
                            setColorSizePrices((current) => ({
                              ...current,
                              [color.id]: {
                                ...(current[color.id] ?? {}),
                                [String(size)]: event.target.value,
                              },
                            }))
                          }
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <Text size="small" className="text-ui-fg-subtle">Сейчас: <strong>{livePrices?.variants.length ?? product.variants?.length ?? 0}</strong> · после сохранения: <strong>{colors.length * parsedSizes.length}</strong> вариантов</Text>
        {livePricesFailed ? <Text size="small" className="text-ui-fg-error">Не удалось загрузить текущие цены вариантов — в таблице показаны цены из настроек товара.</Text> : null}
        {message ? <Text size="small" className="text-ui-fg-interactive">{message}</Text> : null}
        {error ? <Text size="small" className="text-ui-fg-error">{error}</Text> : null}

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setColors([...DEFAULT_HANDLES_COLORS])
              setSizes(DEFAULT_HANDLES_SIZES_MM.join(", "))
            }}
          >
            Стандартные покрытия
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              const defaults = DEFAULT_COLOR_SIZE_PRICES_RUB
              setSizes(DEFAULT_HANDLES_SIZES_MM.join(", "))
              setColorSizePrices(
                Object.fromEntries(
                  colors.map((color) => [
                    color.id,
                    Object.fromEntries(
                      DEFAULT_HANDLES_SIZES_MM.map((size) => [
                        String(size),
                        String(
                          defaults[color.id]?.[String(size)] ??
                            sizePrices[String(size)] ??
                            basePrice
                        ),
                      ])
                    ),
                  ])
                )
              )
            }}
          >
            Прайс LONSO
          </Button>
          <Button type="button" variant="primary" isLoading={isPending} onClick={() => saveAndSync()}>Сохранить и обновить варианты</Button>
        </div>
      </div>
    </Container>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><Label>{label}</Label><div className="mt-1">{children}</div></div>
}

export const config = defineWidgetConfig({ zone: "product.details.after" })

export default ProductHandlesCatalogWidget
