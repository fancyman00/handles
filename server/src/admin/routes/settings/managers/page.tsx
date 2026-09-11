import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Button, Container, Heading, Label, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import React from "react"

import { sdk } from "../../../lib/sdk"

type ManagerList = "orders" | "support"
type Settings = Record<ManagerList, string[]> & { fallback: string | null }

const LISTS: { key: ManagerList; label: string; hint: string }[] = [
  {
    key: "orders",
    label: "Заказы",
    hint: "Письмо о каждом новом заказе и каждой смене статуса доставки.",
  },
  {
    key: "support",
    label: "Поддержка",
    hint: "Письмо о каждом новом вопросе из чата на витрине.",
  },
]

/**
 * Two mailing lists — orders and support — each a textarea with one address
 * per line. Both are small and rarely change, so one form saves them together.
 */
const ManagerNotificationsPage = () => {
  const queryClient = useQueryClient()
  const [draft, setDraft] = React.useState<Partial<Record<ManagerList, string>>>({})

  const settings = useQuery({
    queryKey: ["settings-managers"],
    queryFn: () => sdk.client.fetch<Settings>("/admin/settings/managers"),
  })

  const save = useMutation({
    mutationFn: (lists: Partial<Record<ManagerList, string>>) =>
      sdk.client.fetch<Settings>("/admin/settings/managers", {
        method: "POST",
        body: lists,
      }),
    onSuccess: (data) => {
      setDraft({})
      queryClient.setQueryData(["settings-managers"], data)
      toast.success("Сохранено")
    },
    onError: (error: Error) => toast.error(error.message || "Не удалось сохранить"),
  })

  const valueOf = (key: ManagerList) =>
    draft[key] ?? settings.data?.[key].join("\n") ?? ""
  const dirty = Object.keys(draft).length > 0

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-col gap-y-1 px-6 py-4">
        <Heading level="h1">Уведомления менеджерам</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          По одному адресу на строку.{" "}
          {settings.data?.fallback
            ? `Пустой список означает, что письма идут на ${settings.data.fallback} (логин SMTP).`
            : "Пустой список означает, что письма никому не уходят."}
        </Text>
      </div>
      <form
        className="flex flex-col gap-y-6 px-6 py-4"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate(draft)
        }}
      >
        {LISTS.map((list) => (
          <div key={list.key} className="flex flex-col gap-y-2">
            <Label htmlFor={`managers-${list.key}`}>{list.label}</Label>
            <Text size="small" className="text-ui-fg-subtle">
              {list.hint}
            </Text>
            <Textarea
              id={`managers-${list.key}`}
              rows={4}
              value={valueOf(list.key)}
              placeholder={"manager@example.ru\nsklad@example.ru"}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, [list.key]: event.target.value }))
              }
              disabled={settings.isLoading}
            />
          </div>
        ))}
        <div>
          <Button type="submit" isLoading={save.isPending} disabled={!dirty}>
            Сохранить
          </Button>
        </div>
      </form>
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Уведомления менеджерам",
})

export default ManagerNotificationsPage
