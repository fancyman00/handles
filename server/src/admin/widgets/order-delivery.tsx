import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Label,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import React, { useEffect, useState } from "react"

import { sdk } from "../lib/sdk"

type Summary = {
  stage: string
  stageLabel: string
  carrier: "yandex" | "ozon" | "wb" | "manual"
  carrierLabel: string
  apiCarrier: boolean
  deliveryType: "pickup" | "courier" | null
  pickupPoint: { name: string; address: string } | null
  requestId: string
  yandexState: string
  yandexStateLabel: string
  trackingNumber: string
  trackingUrl: string
  fulfillmentId: string
  shipped: boolean
  delivered: boolean
  canceled: boolean
  paid: boolean
}

type Panel = {
  order_id: string
  display_id: number
  email: string
  payment_status: string
  fulfillment_status: string
  summary: Summary
  timeline: { stage: string; label: string; done: boolean; current: boolean }[]
  next_step: string
  pay_url?: string
  can: Record<"sync" | "tracking" | "ship" | "deliver" | "notify", boolean>
}

type Action =
  | { action: "sync" | "ship" | "deliver" | "notify" }
  | {
      action: "tracking"
      tracking_number: string
      tracking_url: string
      notify: boolean
    }

const PAYMENT_LABELS: Record<string, string> = {
  not_paid: "Не оплачен",
  awaiting: "Ожидает оплаты",
  authorized: "Авторизован",
  partially_authorized: "Частично авторизован",
  captured: "Оплачен",
  partially_captured: "Частично оплачен",
  refunded: "Возвращён",
  partially_refunded: "Частично возвращён",
  canceled: "Отменён",
  requires_action: "Требует действия",
}

/**
 * The manager's delivery panel. Yandex Delivery books the parcel over the API
 * the moment a fulfillment is created; Ozon, Wildberries and the negotiated
 * option are booked by hand in the carrier's own dashboard — so the panel says
 * out loud which of the two this order is, and every button here also sends the
 * buyer the matching e-mail.
 */
const OrderDeliveryWidget = ({
  data: order,
}: DetailWidgetProps<HttpTypes.AdminOrder>) => {
  const queryClient = useQueryClient()
  const [trackingNumber, setTrackingNumber] = useState("")
  const [trackingUrl, setTrackingUrl] = useState("")

  const { data: panel, isLoading } = useQuery({
    queryKey: ["delivery-panel", order.id],
    queryFn: () =>
      sdk.client.fetch<Panel>(`/admin/delivery/orders/${order.id}`),
  })

  useEffect(() => {
    if (!panel) return
    setTrackingNumber(panel.summary.trackingNumber)
    setTrackingUrl(panel.summary.trackingUrl)
  }, [panel?.summary.trackingNumber, panel?.summary.trackingUrl])

  const { mutateAsync, isPending } = useMutation({
    mutationFn: (body: Action) =>
      sdk.client.fetch<Panel>(`/admin/delivery/orders/${order.id}`, {
        method: "POST",
        body,
      }),
    onSuccess: (next) => {
      queryClient.setQueryData(["delivery-panel", order.id], next)
      queryClient.invalidateQueries({ queryKey: ["orders", order.id] })
    },
  })

  const run = async (body: Action, done: string) => {
    try {
      await mutateAsync(body)
      toast.success(done)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Действие не выполнено."
      )
    }
  }

  if (isLoading || !panel) {
    return (
      <Container className="divide-y p-0">
        <div className="px-6 py-4">
          <Heading level="h2">Доставка</Heading>
          <Text size="small" className="text-ui-fg-subtle mt-2">
            Загружаем статус…
          </Text>
        </div>
      </Container>
    )
  }

  const { summary } = panel
  // Set by an insert card at checkout (bonus-card module, FREE_DELIVERY_META).
  const freeDeliveryRaw = (order.metadata as Record<string, unknown> | null)?.bonus_free_delivery_code
  const freeDeliveryCode = typeof freeDeliveryRaw === "string" ? freeDeliveryRaw : null

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between gap-3 px-6 py-4">
        <div className="flex items-center gap-3">
          <Heading level="h2">Доставка</Heading>
          <Badge size="2xsmall">{summary.carrierLabel}</Badge>
          <Badge size="2xsmall" color={summary.apiCarrier ? "green" : "orange"}>
            {summary.apiCarrier ? "заявка по API" : "оформляет менеджер"}
          </Badge>
        </div>
        <Badge size="2xsmall" color={summary.canceled ? "red" : "grey"}>
          {summary.stageLabel}
        </Badge>
      </div>

      {!summary.paid && !summary.canceled && panel.pay_url ? (
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div>
            <Text size="small" weight="plus">
              Ссылка на оплату картой или по QR
            </Text>
            <Text size="small" className="text-ui-fg-subtle break-all">
              {panel.pay_url}
            </Text>
          </div>
          <Button
            size="small"
            variant="secondary"
            onClick={() => {
              void navigator.clipboard
                .writeText(panel.pay_url!)
                .then(() => toast.success("Ссылка скопирована — отправьте её клиенту"))
                .catch(() => toast.error("Не удалось скопировать"))
            }}
          >
            Скопировать
          </Button>
        </div>
      ) : null}

      {freeDeliveryCode ? (
        <div className="bg-ui-tag-green-bg px-6 py-3">
          <Text size="small" weight="plus">
            Доставка за счёт LONSO — бонус вкладыша {freeDeliveryCode}
          </Text>
          <Text size="small" className="text-ui-fg-subtle">
            При оформлении в Яндексе выберите оплату отправителем.
          </Text>
        </div>
      ) : null}

      <div className="px-6 py-4">
        <Timeline steps={panel.timeline} canceled={summary.canceled} />
      </div>

      <div className="bg-ui-bg-subtle px-6 py-4">
        <Text size="small" weight="plus">
          Что делать дальше
        </Text>
        <Text size="small" className="text-ui-fg-subtle mt-1">
          {panel.next_step}
        </Text>
      </div>

      <div className="grid grid-cols-1 gap-x-6 gap-y-2 px-6 py-4 md:grid-cols-2">
        <Fact label="Оплата" value={PAYMENT_LABELS[panel.payment_status] ?? panel.payment_status} />
        <Fact
          label="Способ"
          value={
            summary.deliveryType === "pickup"
              ? "Пункт выдачи"
              : summary.deliveryType === "courier"
                ? "Курьер"
                : "—"
          }
        />
        {summary.pickupPoint && (
          <Fact
            label="Пункт выдачи"
            value={[summary.pickupPoint.name, summary.pickupPoint.address]
              .filter((part, index, all) => part && all.indexOf(part) === index)
              .join(", ")}
          />
        )}
        {summary.requestId && (
          <Fact label="Заявка в Яндексе" value={summary.requestId} />
        )}
        {summary.yandexState && (
          <Fact
            label="Статус в Яндексе"
            value={`${summary.yandexStateLabel} (${summary.yandexState})`}
          />
        )}
        {summary.trackingNumber && (
          <Fact label="Трек-номер" value={summary.trackingNumber} />
        )}
        <Fact label="Письма уходят на" value={panel.email || "—"} />
      </div>

      {panel.can.tracking && (
        <div className="flex flex-col gap-3 px-6 py-4 md:flex-row md:items-end">
          <div className="flex-1">
            <Label size="xsmall">Трек-номер {summary.carrierLabel}</Label>
            <Input
              className="mt-1"
              value={trackingNumber}
              placeholder="Например, 0012345678"
              onChange={(event) => setTrackingNumber(event.target.value)}
            />
          </div>
          <div className="flex-1">
            <Label size="xsmall">Ссылка на отслеживание</Label>
            <Input
              className="mt-1"
              value={trackingUrl}
              placeholder="https://…"
              onChange={(event) => setTrackingUrl(event.target.value)}
            />
          </div>
          <Button
            variant="secondary"
            isLoading={isPending}
            onClick={() =>
              run(
                {
                  action: "tracking",
                  tracking_number: trackingNumber,
                  tracking_url: trackingUrl,
                  notify: true,
                },
                "Трек сохранён, покупателю отправлено письмо."
              )
            }
          >
            Сохранить и уведомить
          </Button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 px-6 py-4">
        {panel.can.sync && (
          <Button
            variant="secondary"
            isLoading={isPending}
            onClick={() => run({ action: "sync" }, "Статус обновлён из Яндекса.")}
          >
            Обновить статус из Яндекса
          </Button>
        )}
        {panel.can.ship && (
          <Button
            variant="secondary"
            isLoading={isPending}
            onClick={() =>
              run({ action: "ship" }, "Отмечено отправленным, письмо ушло.")
            }
          >
            Отметить отправленным
          </Button>
        )}
        {panel.can.deliver && (
          <Button
            variant="secondary"
            isLoading={isPending}
            onClick={() =>
              run({ action: "deliver" }, "Отмечено доставленным, письмо ушло.")
            }
          >
            Отметить доставленным
          </Button>
        )}
        <Button
          variant="transparent"
          isLoading={isPending}
          onClick={() =>
            run({ action: "notify" }, "Письмо со статусом отправлено повторно.")
          }
        >
          Отправить письмо ещё раз
        </Button>
      </div>
    </Container>
  )
}

function Timeline({
  steps,
  canceled,
}: {
  steps: Panel["timeline"]
  canceled: boolean
}) {
  if (canceled) {
    return (
      <Text size="small" className="text-ui-fg-error">
        Заказ отменён.
      </Text>
    )
  }
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-2">
      {steps.map((step, index) => (
        <li key={step.stage} className="flex items-center gap-2">
          <span
            className={[
              "flex h-5 w-5 items-center justify-center rounded-full border text-[10px]",
              step.current
                ? "border-ui-fg-interactive bg-ui-fg-interactive text-ui-contrast-fg-primary"
                : step.done
                  ? "border-ui-border-base bg-ui-bg-component text-ui-fg-subtle"
                  : "border-ui-border-base text-ui-fg-muted",
            ].join(" ")}
          >
            {step.done && !step.current ? "✓" : index + 1}
          </span>
          <Text
            size="small"
            weight={step.current ? "plus" : "regular"}
            className={step.current ? undefined : "text-ui-fg-subtle"}
          >
            {step.label}
          </Text>
          {index < steps.length - 1 && (
            <span className="text-ui-fg-muted px-1">→</span>
          )}
        </li>
      ))}
    </ol>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-dashed border-ui-border-base py-1 last:border-0">
      <Text size="small" className="text-ui-fg-subtle">
        {label}
      </Text>
      <Text size="small" className="text-right">
        {value}
      </Text>
    </div>
  )
}

export const config = defineWidgetConfig({ zone: "order.details.before" })

export default OrderDeliveryWidget
