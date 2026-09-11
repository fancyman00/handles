import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import React from "react"

import { sdk } from "../../lib/sdk"

type ThreadStatus = "open" | "answered" | "closed"

type Thread = {
  id: string
  status: ThreadStatus
  email: string | null
  name: string | null
  subject: string
  last_message_at: string
  customer_id?: string | null
  seller_unread?: boolean
  page_url?: string | null
  created_at?: string
}

type Message = {
  id: string
  author: "visitor" | "seller"
  body: string
  created_at: string
}

type KnowledgeItem = {
  id: string
  question: string
  answer: string
  topic: string | null
  status: "draft" | "approved"
  created_at: string
}

const STATUS_LABEL: Record<ThreadStatus, string> = {
  open: "Ждёт ответа",
  answered: "Отвечен",
  closed: "Закрыт",
}

const FILTERS: { value: ThreadStatus | "all"; label: string }[] = [
  { value: "open", label: "Ждут ответа" },
  { value: "answered", label: "Отвеченные" },
  { value: "closed", label: "Закрытые" },
  { value: "all", label: "Все" },
]

function formatWhen(value: string): string {
  try {
    return new Date(value).toLocaleString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch {
    return value
  }
}

/** The thread id an answer letter links to, so the Seller lands on it. */
function threadFromUrl(): string | null {
  if (typeof window === "undefined") return null
  return new URLSearchParams(window.location.search).get("thread")
}

const SupportPage = () => {
  const [tab, setTab] = React.useState<"inbox" | "knowledge">("inbox")
  const [filter, setFilter] = React.useState<ThreadStatus | "all">("open")
  const [selected, setSelected] = React.useState<string | null>(threadFromUrl())

  const queryClient = useQueryClient()

  const threads = useQuery({
    queryKey: ["support-threads", filter],
    queryFn: () =>
      sdk.client.fetch<{ threads: Thread[]; count: number; unread_count: number }>(
        `/admin/support/threads${filter === "all" ? "" : `?status=${filter}`}`
      ),
    // The Seller keeps this screen open while working; new questions should
    // appear without a manual reload.
    refetchInterval: 15000,
  })

  const unread = threads.data?.unread_count ?? 0

  return (
    <Container className="p-0">
      <div className="border-ui-border-base flex items-center justify-between gap-4 border-b px-6 py-5">
        <div>
          <Heading level="h1">Вопросы покупателей</Heading>
          <Text className="text-ui-fg-subtle mt-1">
            Переписка с сайта и база знаний, которую из неё собирают.
          </Text>
        </div>
        <div className="flex gap-2">
          <Button
            variant={tab === "inbox" ? "primary" : "secondary"}
            onClick={() => setTab("inbox")}
          >
            Диалоги{unread ? ` · ${unread}` : ""}
          </Button>
          <Button
            variant={tab === "knowledge" ? "primary" : "secondary"}
            onClick={() => setTab("knowledge")}
          >
            База знаний
          </Button>
        </div>
      </div>

      {tab === "inbox" ? (
        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr]">
          <div className="border-ui-border-base border-b lg:border-b-0 lg:border-r">
            <div className="flex flex-wrap gap-2 p-4">
              {FILTERS.map((f) => (
                <Button
                  key={f.value}
                  size="small"
                  variant={filter === f.value ? "primary" : "transparent"}
                  onClick={() => setFilter(f.value)}
                >
                  {f.label}
                </Button>
              ))}
            </div>
            <div className="max-h-[70vh] overflow-y-auto">
              {threads.isLoading ? <Text className="px-4 pb-4">Загружаем…</Text> : null}
              {!threads.isLoading && !threads.data?.threads.length ? (
                <Text className="text-ui-fg-subtle px-4 pb-4">Вопросов нет.</Text>
              ) : null}
              {threads.data?.threads.map((thread) => (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => setSelected(thread.id)}
                  className={`border-ui-border-base w-full border-t px-4 py-3 text-left ${
                    selected === thread.id ? "bg-ui-bg-base-pressed" : "hover:bg-ui-bg-base-hover"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Text size="small" weight="plus" className="truncate">
                      {thread.name || thread.email || "Гость"}
                    </Text>
                    {thread.seller_unread ? <Badge size="2xsmall" color="orange">новое</Badge> : null}
                  </div>
                  <Text size="small" className="text-ui-fg-subtle mt-1 line-clamp-2">
                    {thread.subject}
                  </Text>
                  <Text size="xsmall" className="text-ui-fg-muted mt-1">
                    {formatWhen(thread.last_message_at)} · {STATUS_LABEL[thread.status]}
                  </Text>
                </button>
              ))}
            </div>
          </div>

          <div className="p-6">
            {selected ? (
              <ThreadView
                threadId={selected}
                onChanged={() => {
                  queryClient.invalidateQueries({ queryKey: ["support-threads"] })
                }}
              />
            ) : (
              <Text className="text-ui-fg-subtle">Выберите диалог слева.</Text>
            )}
          </div>
        </div>
      ) : (
        <KnowledgeView />
      )}
    </Container>
  )
}

const ThreadView = ({
  threadId,
  onChanged,
}: {
  threadId: string
  onChanged: () => void
}) => {
  const [draft, setDraft] = React.useState("")
  const [filing, setFiling] = React.useState<{ question: string; answer: string; messageId: string } | null>(null)
  const queryClient = useQueryClient()

  const thread = useQuery({
    queryKey: ["support-thread", threadId],
    queryFn: () =>
      sdk.client.fetch<{ thread: Thread; messages: Message[] }>(
        `/admin/support/threads/${threadId}`
      ),
    refetchInterval: 15000,
  })

  const reply = useMutation({
    mutationFn: (message: string) =>
      sdk.client.fetch<{ message: Message; answers_question: string }>(
        `/admin/support/threads/${threadId}/messages`,
        { method: "POST", body: { message } }
      ),
    onSuccess: (data) => {
      setDraft("")
      queryClient.invalidateQueries({ queryKey: ["support-thread", threadId] })
      onChanged()
      // Offered right here, while the answer is fresh: a pair filed later, out
      // of a long transcript, is a pair nobody files.
      if (data.answers_question) {
        setFiling({
          question: data.answers_question,
          answer: data.message.body,
          messageId: data.message.id,
        })
      }
      toast.success("Ответ отправлен")
    },
    onError: () => toast.error("Не удалось отправить ответ"),
  })

  const setStatus = useMutation({
    mutationFn: (status: ThreadStatus) =>
      sdk.client.fetch(`/admin/support/threads/${threadId}`, {
        method: "POST",
        body: { status },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["support-thread", threadId] })
      onChanged()
    },
  })

  if (thread.isLoading) return <Text>Загружаем переписку…</Text>
  if (!thread.data) return <Text className="text-ui-fg-error">Диалог не найден.</Text>

  const { thread: head, messages } = thread.data

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Heading level="h2">{head.name || head.email || "Гость"}</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            {head.email ? `${head.email} · ` : "Без адреса — ответ увидит только в чате · "}
            {STATUS_LABEL[head.status]}
            {head.page_url ? ` · ${head.page_url}` : ""}
          </Text>
        </div>
        <div className="flex gap-2">
          {head.customer_id ? (
            <Button size="small" variant="secondary" asChild>
              <a href={`/app/customers/${head.customer_id}`}>Карточка покупателя</a>
            </Button>
          ) : null}
          <Button
            size="small"
            variant="secondary"
            onClick={() => setStatus.mutate(head.status === "closed" ? "open" : "closed")}
          >
            {head.status === "closed" ? "Открыть снова" : "Закрыть"}
          </Button>
        </div>
      </div>

      <div className="border-ui-border-base flex max-h-[45vh] flex-col gap-3 overflow-y-auto rounded-lg border p-4">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`max-w-[80%] rounded-lg px-3 py-2 ${
              message.author === "seller"
                ? "bg-ui-bg-component self-end"
                : "bg-ui-bg-subtle self-start"
            }`}
          >
            <Text size="small" className="whitespace-pre-wrap">
              {message.body}
            </Text>
            <div className="mt-1 flex items-center gap-2">
              <Text size="xsmall" className="text-ui-fg-muted">
                {message.author === "seller" ? "Вы" : "Покупатель"} ·{" "}
                {formatWhen(message.created_at)}
              </Text>
              {message.author === "seller" ? (
                <button
                  type="button"
                  className="text-ui-fg-interactive text-xs"
                  onClick={() => {
                    const index = messages.findIndex((m) => m.id === message.id)
                    const question = [...messages.slice(0, index)]
                      .reverse()
                      .find((m) => m.author === "visitor")
                    setFiling({
                      question: question?.body ?? "",
                      answer: message.body,
                      messageId: message.id,
                    })
                  }}
                >
                  В базу знаний
                </button>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      {filing ? (
        <FilingForm
          initial={filing}
          threadId={threadId}
          onClose={() => setFiling(null)}
        />
      ) : null}

      <div className="flex flex-col gap-2">
        <Textarea
          rows={4}
          value={draft}
          placeholder="Ответ покупателю…"
          onChange={(event) => setDraft(event.target.value)}
        />
        <div className="flex justify-end">
          <Button
            isLoading={reply.isPending}
            disabled={!draft.trim()}
            onClick={() => reply.mutate(draft.trim())}
          >
            Отправить
          </Button>
        </div>
      </div>
    </div>
  )
}

/**
 * The curation step. Both texts are editable before filing: the buyer's
 * wording is often half a sentence, and the answer often carries an order
 * number that must not end up in the training set.
 */
const FilingForm = ({
  initial,
  threadId,
  onClose,
}: {
  initial: { question: string; answer: string; messageId: string }
  threadId: string
  onClose: () => void
}) => {
  const [question, setQuestion] = React.useState(initial.question)
  const [answer, setAnswer] = React.useState(initial.answer)
  const [topic, setTopic] = React.useState("")
  const queryClient = useQueryClient()

  const file = useMutation({
    mutationFn: () =>
      sdk.client.fetch<{ already_filed?: boolean }>("/admin/support/knowledge", {
        method: "POST",
        body: {
          question,
          answer,
          topic: topic.trim() || null,
          thread_id: threadId,
          source_message_id: initial.messageId,
        },
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["support-knowledge"] })
      toast.success(data.already_filed ? "Этот ответ уже в базе" : "Добавлено в базу знаний")
      onClose()
    },
    onError: () => toast.error("Не удалось сохранить"),
  })

  return (
    <div className="border-ui-border-base bg-ui-bg-subtle flex flex-col gap-3 rounded-lg border p-4">
      <Heading level="h3">В базу знаний</Heading>
      <Text size="small" className="text-ui-fg-subtle">
        Отредактируйте формулировки — в обучение попадёт именно этот текст.
        Уберите имена, адреса и номера заказов.
      </Text>
      <Textarea
        rows={3}
        value={question}
        placeholder="Вопрос"
        onChange={(event) => setQuestion(event.target.value)}
      />
      <Textarea
        rows={4}
        value={answer}
        placeholder="Ответ"
        onChange={(event) => setAnswer(event.target.value)}
      />
      <Input
        value={topic}
        placeholder="Тема: доставка, размеры, покрытия…"
        onChange={(event) => setTopic(event.target.value)}
      />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Отмена
        </Button>
        <Button
          isLoading={file.isPending}
          disabled={!question.trim() || !answer.trim()}
          onClick={() => file.mutate()}
        >
          Сохранить
        </Button>
      </div>
    </div>
  )
}

const KnowledgeView = () => {
  const queryClient = useQueryClient()
  const items = useQuery({
    queryKey: ["support-knowledge"],
    queryFn: () =>
      sdk.client.fetch<{ knowledge_items: KnowledgeItem[]; count: number }>(
        "/admin/support/knowledge"
      ),
  })

  const download = async () => {
    // A plain link would drop the admin session on a separate backend origin,
    // so fetch it with credentials and hand the browser a blob.
    const base = (import.meta.env.VITE_BACKEND_URL || "/").replace(/\/$/, "")
    const response = await fetch(`${base}/admin/support/knowledge/export`, {
      credentials: "include",
    })
    if (!response.ok) {
      toast.error("Не удалось выгрузить базу знаний")
      return
    }
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `support-knowledge-${new Date().toISOString().slice(0, 10)}.jsonl`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Text className="text-ui-fg-subtle">
          {items.data?.count ?? 0} пар «вопрос — ответ». Файл JSONL: по строке на
          пару, готов для дообучения модели.
        </Text>
        <Button variant="secondary" onClick={download}>
          Скачать JSONL
        </Button>
      </div>

      {items.isLoading ? <Text>Загружаем…</Text> : null}
      {!items.isLoading && !items.data?.knowledge_items.length ? (
        <div className="border-ui-border-base rounded-lg border border-dashed p-8 text-center">
          <Heading level="h2">База знаний пуста</Heading>
          <Text className="text-ui-fg-subtle mt-2">
            Ответьте на вопрос в диалогах и нажмите «В базу знаний».
          </Text>
        </div>
      ) : null}

      <div className="flex flex-col gap-3">
        {items.data?.knowledge_items.map((item) => (
          <KnowledgeRow
            key={item.id}
            item={item}
            onChanged={() =>
              queryClient.invalidateQueries({ queryKey: ["support-knowledge"] })
            }
          />
        ))}
      </div>
    </div>
  )
}

const KnowledgeRow = ({
  item,
  onChanged,
}: {
  item: KnowledgeItem
  onChanged: () => void
}) => {
  const [editing, setEditing] = React.useState(false)
  const [question, setQuestion] = React.useState(item.question)
  const [answer, setAnswer] = React.useState(item.answer)
  const [topic, setTopic] = React.useState(item.topic ?? "")

  const save = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/support/knowledge/${item.id}`, {
        method: "POST",
        body: { question, answer, topic: topic.trim() || null },
      }),
    onSuccess: () => {
      setEditing(false)
      onChanged()
      toast.success("Сохранено")
    },
  })

  const remove = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/support/knowledge/${item.id}`, { method: "DELETE" }),
    onSuccess: () => {
      onChanged()
      toast.success("Удалено")
    },
  })

  return (
    <div className="border-ui-border-base rounded-lg border p-4">
      {editing ? (
        <div className="flex flex-col gap-2">
          <Textarea rows={3} value={question} onChange={(e) => setQuestion(e.target.value)} />
          <Textarea rows={4} value={answer} onChange={(e) => setAnswer(e.target.value)} />
          <Input value={topic} placeholder="Тема" onChange={(e) => setTopic(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditing(false)}>
              Отмена
            </Button>
            <Button isLoading={save.isPending} onClick={() => save.mutate()}>
              Сохранить
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-4">
          <div>
            {item.topic ? (
              <Badge size="2xsmall" className="mb-2">
                {item.topic}
              </Badge>
            ) : null}
            <Text weight="plus" className="whitespace-pre-wrap">
              {item.question}
            </Text>
            <Text size="small" className="text-ui-fg-subtle mt-2 whitespace-pre-wrap">
              {item.answer}
            </Text>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button size="small" variant="secondary" onClick={() => setEditing(true)}>
              Править
            </Button>
            <Button
              size="small"
              variant="danger"
              isLoading={remove.isPending}
              onClick={() => remove.mutate()}
            >
              Удалить
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Вопросы покупателей",
  rank: 2,
})

export default SupportPage
