import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Badge, Button, Container, Heading, Input, Label, Table, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import React, { useState } from "react"

import { sdk } from "../../lib/sdk"

type Bonus = "discount5" | "privilege3" | "free_delivery"

type Batch = {
  batch: string
  created_at: string
  total: number
  used: number
  chosen: number
  discount5: number
  privilege3: number
  free_delivery: number
}

type Recent = {
  code: string
  batch: string
  status: "chosen" | "used"
  bonus: Bonus | null
  order_id: string | null
  customer_id: string | null
  used_at: string | null
  updated_at: string
}

const BONUS_LABEL: Record<Bonus, string> = {
  discount5: "−5% на заказ",
  privilege3: "Привилегия 3%",
  free_delivery: "Доставка за счёт LONSO",
}

const STATUS_LABEL = { new: "Не активирован", chosen: "Выбран, ждёт заказа", used: "Использован" }

function downloadCsv(batch: string, rows: { code: string; status?: string; bonus?: Bonus | null }[]) {
  const lines = ["code;status;bonus"].concat(
    rows.map((r) => [r.code, r.status ?? "new", r.bonus ?? ""].join(";"))
  )
  // BOM so Excel opens the Cyrillic batch name in the file correctly.
  const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `вкладыши-${batch.replace(/[^\p{L}\p{N}_-]+/gu, "_")}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" }) : "—"

const BonusCodesPage = () => {
  const queryClient = useQueryClient()
  const [count, setCount] = useState("500")
  const [batch, setBatch] = useState("")

  const { data, isLoading } = useQuery({
    queryKey: ["bonus-codes"],
    queryFn: () => sdk.client.fetch<{ batches: Batch[]; recent: Recent[] }>("/admin/bonus-codes"),
  })

  const generate = useMutation({
    mutationFn: () =>
      sdk.client.fetch<{ batch: string; codes: string[] }>("/admin/bonus-codes", {
        method: "POST",
        body: { count: Number(count), batch: batch.trim() },
      }),
    onSuccess: (result) => {
      downloadCsv(result.batch, result.codes.map((code) => ({ code })))
      toast.success(`Создано кодов: ${result.codes.length}`, {
        description: "CSV для типографии скачан",
      })
      setBatch("")
      queryClient.invalidateQueries({ queryKey: ["bonus-codes"] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const exportBatch = async (name: string) => {
    try {
      const result = await sdk.client.fetch<{ codes: { code: string; status: string; bonus: Bonus | null }[] }>(
        `/admin/bonus-codes?batch=${encodeURIComponent(name)}`
      )
      downloadCsv(name, result.codes)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось выгрузить")
    }
  }

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="divide-y p-0">
        <div className="px-6 py-4">
          <Heading level="h1">Вкладыши в упаковку</Heading>
          <Text size="small" className="text-ui-fg-subtle mt-1">
            У каждой карточки свой одноразовый код. Покупатель вводит его в поле промокода при
            оформлении и выбирает один бонус: −5% на этот заказ, привилегию 3% навсегда (нужен вход
            в кабинет) или доставку за счёт LONSO — её менеджер видит в заказе и в письме о новом
            заказе. Код сгорает, когда с ним оформлен заказ.
          </Text>
        </div>
        <form
          className="flex flex-wrap items-end gap-3 px-6 py-4"
          onSubmit={(event) => {
            event.preventDefault()
            generate.mutate()
          }}
        >
          <div className="flex flex-col gap-1">
            <Label htmlFor="bonus-batch">Название партии</Label>
            <Input
              id="bonus-batch"
              placeholder="Например, «Ноябрь 2026, WB»"
              value={batch}
              onChange={(event) => setBatch(event.target.value)}
              className="w-72"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="bonus-count">Сколько карточек</Label>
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
          <Button type="submit" isLoading={generate.isPending} disabled={!batch.trim() || !Number(count)}>
            Создать коды и скачать CSV
          </Button>
        </form>
      </Container>

      <Container className="p-0">
        <div className="px-6 py-4">
          <Heading level="h2">Партии</Heading>
        </div>
        {isLoading ? (
          <Text className="px-6 pb-4">Загрузка…</Text>
        ) : !data?.batches.length ? (
          <Text className="text-ui-fg-subtle px-6 pb-4">Партий пока нет.</Text>
        ) : (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Партия</Table.HeaderCell>
                <Table.HeaderCell>Создана</Table.HeaderCell>
                <Table.HeaderCell>Кодов</Table.HeaderCell>
                <Table.HeaderCell>Использовано</Table.HeaderCell>
                <Table.HeaderCell>−5%</Table.HeaderCell>
                <Table.HeaderCell>3%</Table.HeaderCell>
                <Table.HeaderCell>Доставка</Table.HeaderCell>
                <Table.HeaderCell />
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {data.batches.map((row) => (
                <Table.Row key={row.batch}>
                  <Table.Cell>{row.batch}</Table.Cell>
                  <Table.Cell>{formatDate(row.created_at)}</Table.Cell>
                  <Table.Cell>{row.total}</Table.Cell>
                  <Table.Cell>
                    {row.used}
                    {row.chosen ? ` (+${row.chosen} в корзинах)` : ""}
                  </Table.Cell>
                  <Table.Cell>{row.discount5}</Table.Cell>
                  <Table.Cell>{row.privilege3}</Table.Cell>
                  <Table.Cell>{row.free_delivery}</Table.Cell>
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
            <Heading level="h2">Последние активации</Heading>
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
                  <Table.Cell>{row.bonus ? BONUS_LABEL[row.bonus] : "—"}</Table.Cell>
                  <Table.Cell>
                    <Badge size="2xsmall" color={row.status === "used" ? "green" : "orange"}>
                      {STATUS_LABEL[row.status]}
                    </Badge>
                  </Table.Cell>
                  <Table.Cell>
                    {row.order_id ? <a href={`/app/orders/${row.order_id}`} className="text-ui-fg-interactive">Открыть</a> : "—"}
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
  label: "Вкладыши",
  rank: 3,
})

export default BonusCodesPage
