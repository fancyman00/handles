import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Badge, Button, Container, Heading, Input, Label, Select, Table, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import React, { useState } from "react"

import { sdk } from "../../lib/sdk"

type Bonus = "discount5" | "privilege3" | "free_delivery"

type Batch = {
  batch: string
  bonus: Bonus | null
  percent: number | null
  created_at: string
  total: number
  used: number
  chosen: number
}

type Recent = {
  code: string
  batch: string
  status: "chosen" | "used"
  bonus: Bonus | null
  percent: number | null
  order_id: string | null
  used_at: string | null
  updated_at: string
}

const BONUS_LABEL: Record<Bonus, string> = {
  discount5: "Скидка на один заказ",
  privilege3: "Система привилегий с уровня 3%",
  free_delivery: "Доставка за счёт LONSO",
}

/** "Скидка 12% на один заказ" — the percent lives on the code, 5 on old ones. */
const bonusLabel = (bonus: Bonus | null, percent?: number | null) =>
  !bonus ? "—" : bonus === "discount5" ? `Скидка ${percent ?? 5}% на один заказ` : BONUS_LABEL[bonus]

const STATUS_LABEL = { chosen: "В корзине, ждёт заказа", used: "Использован" }

function downloadCsv(
  batch: string,
  rows: { code: string; status?: string; bonus?: Bonus | null; percent?: number | null }[]
) {
  const lines = ["code;bonus;status"].concat(
    rows.map((r) => [r.code, bonusLabel(r.bonus ?? null, r.percent), r.status ?? "new"].join(";"))
  )
  // BOM so Excel opens the Cyrillic text correctly.
  const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `коды-${batch.replace(/[^\p{L}\p{N}_-]+/gu, "_")}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" }) : "—"

const BonusCodesPage = () => {
  const queryClient = useQueryClient()
  const [bonus, setBonus] = useState<Bonus>("discount5")
  const [percent, setPercent] = useState("5")
  const [mode, setMode] = useState<"own" | "batch">("own")
  const [ownCode, setOwnCode] = useState("")
  const [count, setCount] = useState("100")
  const [batch, setBatch] = useState("")

  const { data, isLoading } = useQuery({
    queryKey: ["bonus-codes"],
    queryFn: () => sdk.client.fetch<{ batches: Batch[]; recent: Recent[] }>("/admin/bonus-codes"),
  })

  const create = useMutation({
    mutationFn: () =>
      sdk.client.fetch<{ batch: string; bonus: Bonus; percent: number | null; codes: string[] }>(
        "/admin/bonus-codes",
        {
          method: "POST",
          body: {
            bonus,
            ...(bonus === "discount5" ? { percent: Number(percent) } : {}),
            ...(mode === "own"
              ? { code: ownCode.trim(), batch: batch.trim() || ownCode.trim() }
              : { count: Number(count), batch: batch.trim() }),
          },
        }
      ),
    onSuccess: (result) => {
      if (mode === "batch") {
        downloadCsv(
          result.batch,
          result.codes.map((code) => ({ code, bonus: result.bonus, percent: result.percent }))
        )
        toast.success(`Создано кодов: ${result.codes.length}`, { description: "CSV скачан" })
      } else {
        toast.success(`Код ${result.codes[0]} создан`, {
          description: bonusLabel(result.bonus, result.percent),
        })
        setOwnCode("")
      }
      setBatch("")
      queryClient.invalidateQueries({ queryKey: ["bonus-codes"] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const exportBatch = async (name: string) => {
    try {
      const result = await sdk.client.fetch<{
        codes: { code: string; status: string; bonus: Bonus | null; percent: number | null }[]
      }>(
        `/admin/bonus-codes?batch=${encodeURIComponent(name)}`
      )
      downloadCsv(name, result.codes)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось выгрузить")
    }
  }

  const percentOk =
    bonus !== "discount5" || (Number.isInteger(Number(percent)) && Number(percent) >= 1 && Number(percent) <= 90)
  const ready =
    percentOk && (mode === "own" ? Boolean(ownCode.trim()) : Boolean(batch.trim()) && Number(count) > 0)

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="divide-y p-0">
        <div className="px-6 py-4">
          <Heading level="h1">Промокоды и вкладыши</Heading>
          <Text size="small" className="text-ui-fg-subtle mt-1">
            Вы выбираете бонус (для скидки на один заказ — и её процент) и создаёте код — свой для конкретного клиента или партию для
            вкладышей. Покупатель вводит код в поле промокода при оформлении, бонус применяется
            сам. Каждый код одноразовый. Код системы привилегий ставит клиента сразу на уровень
            3%, дальше уровень растёт по сумме покупок; нужен вход в кабинет. Доставка за счёт
            LONSO не меняет сумму заказа — это пометка менеджеру в заказе и в письме.
          </Text>
        </div>
        <form
          className="flex flex-col gap-4 px-6 py-4"
          onSubmit={(event) => {
            event.preventDefault()
            create.mutate()
          }}
        >
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1">
              <Label>Бонус</Label>
              <Select value={bonus} onValueChange={(value) => setBonus(value as Bonus)}>
                <Select.Trigger className="w-64">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {(Object.keys(BONUS_LABEL) as Bonus[]).map((key) => (
                    <Select.Item key={key} value={key}>
                      {BONUS_LABEL[key]}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>
            {bonus === "discount5" ? (
              <div className="flex flex-col gap-1">
                <Label htmlFor="bonus-percent">Скидка, %</Label>
                <Input
                  id="bonus-percent"
                  type="number"
                  min={1}
                  max={90}
                  value={percent}
                  onChange={(event) => setPercent(event.target.value)}
                  className="w-24"
                />
              </div>
            ) : null}
            <div className="flex flex-col gap-1">
              <Label>Что создать</Label>
              <Select value={mode} onValueChange={(value) => setMode(value as "own" | "batch")}>
                <Select.Trigger className="w-64">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  <Select.Item value="own">Свой код для клиента</Select.Item>
                  <Select.Item value="batch">Партию кодов для вкладышей</Select.Item>
                </Select.Content>
              </Select>
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            {mode === "own" ? (
              <div className="flex flex-col gap-1">
                <Label htmlFor="bonus-own">Код</Label>
                <Input
                  id="bonus-own"
                  placeholder="Например, IVANOV5"
                  value={ownCode}
                  onChange={(event) => setOwnCode(event.target.value.toUpperCase())}
                  className="w-64 font-mono"
                />
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                <Label htmlFor="bonus-count">Сколько кодов</Label>
                <Input
                  id="bonus-count"
                  type="number"
                  min={1}
                  max={5000}
                  value={count}
                  onChange={(event) => setCount(event.target.value)}
                  className="w-32"
                />
              </div>
            )}
            <div className="flex flex-col gap-1">
              <Label htmlFor="bonus-batch">
                {mode === "own" ? "Пометка (необязательно)" : "Название партии"}
              </Label>
              <Input
                id="bonus-batch"
                placeholder={mode === "own" ? "Например, «Иванов, мебельщик»" : "Например, «Ноябрь 2026, WB»"}
                value={batch}
                onChange={(event) => setBatch(event.target.value)}
                className="w-72"
              />
            </div>
            <Button type="submit" isLoading={create.isPending} disabled={!ready}>
              {mode === "own" ? "Создать код" : "Создать и скачать CSV"}
            </Button>
          </div>
        </form>
      </Container>

      <Container className="p-0">
        <div className="px-6 py-4">
          <Heading level="h2">Созданные коды</Heading>
        </div>
        {isLoading ? (
          <Text className="px-6 pb-4">Загрузка…</Text>
        ) : !data?.batches.length ? (
          <Text className="text-ui-fg-subtle px-6 pb-4">Кодов пока нет.</Text>
        ) : (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Партия / пометка</Table.HeaderCell>
                <Table.HeaderCell>Бонус</Table.HeaderCell>
                <Table.HeaderCell>Создано</Table.HeaderCell>
                <Table.HeaderCell>Кодов</Table.HeaderCell>
                <Table.HeaderCell>Использовано</Table.HeaderCell>
                <Table.HeaderCell />
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {data.batches.map((row) => (
                <Table.Row key={`${row.batch}:${row.bonus}:${row.percent}`}>
                  <Table.Cell>{row.batch}</Table.Cell>
                  <Table.Cell>{bonusLabel(row.bonus, row.percent)}</Table.Cell>
                  <Table.Cell>{formatDate(row.created_at)}</Table.Cell>
                  <Table.Cell>{row.total}</Table.Cell>
                  <Table.Cell>
                    {row.used}
                    {row.chosen ? ` (+${row.chosen} в корзинах)` : ""}
                  </Table.Cell>
                  <Table.Cell>
                    <Button size="small" variant="secondary" onClick={() => exportBatch(row.batch)}>
                      CSV
                    </Button>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </Container>

      {data?.recent.length ? (
        <Container className="p-0">
          <div className="px-6 py-4">
            <Heading level="h2">Последние применения</Heading>
          </div>
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Код</Table.HeaderCell>
                <Table.HeaderCell>Бонус</Table.HeaderCell>
                <Table.HeaderCell>Статус</Table.HeaderCell>
                <Table.HeaderCell>Заказ</Table.HeaderCell>
                <Table.HeaderCell>Когда</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {data.recent.map((row) => (
                <Table.Row key={row.code}>
                  <Table.Cell className="font-mono">{row.code}</Table.Cell>
                  <Table.Cell>{bonusLabel(row.bonus, row.percent)}</Table.Cell>
                  <Table.Cell>
                    <Badge size="2xsmall" color={row.status === "used" ? "green" : "orange"}>
                      {STATUS_LABEL[row.status]}
                    </Badge>
                  </Table.Cell>
                  <Table.Cell>
                    {row.order_id ? (
                      <a href={`/app/orders/${row.order_id}`} className="text-ui-fg-interactive">
                        Открыть
                      </a>
                    ) : (
                      "—"
                    )}
                  </Table.Cell>
                  <Table.Cell>{formatDate(row.used_at ?? row.updated_at)}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </Container>
      ) : null}
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Промокоды",
  rank: 3,
})

export default BonusCodesPage
