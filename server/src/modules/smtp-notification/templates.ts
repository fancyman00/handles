export type RenderedEmail = {
  subject: string
  text: string
  html: string
}

const BRAND = process.env.EMAIL_BRAND_NAME || "ЛОНСО"

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function layout(heading: string, body: string, link: string, cta: string): string {
  return `<!doctype html>
<html lang="ru"><body style="margin:0;background:#f4f2ee;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#1c1a17">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e2ded7">
    <tr><td style="padding:28px 32px">
      <p style="margin:0 0 24px;font-size:11px;letter-spacing:.28em;text-transform:uppercase;color:#8a8279">${escapeHtml(BRAND)}</p>
      <h1 style="margin:0 0 12px;font-size:20px;font-weight:600">${escapeHtml(heading)}</h1>
      <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#4a453f">${escapeHtml(body)}</p>
      <p style="margin:0 0 24px"><a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 22px;background:#1c1a17;color:#fff;text-decoration:none;font-size:13px;letter-spacing:.12em;text-transform:uppercase">${escapeHtml(cta)}</a></p>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#8a8279">Если кнопка не работает, откройте ссылку вручную:<br><a href="${escapeHtml(link)}" style="color:#8a8279">${escapeHtml(link)}</a></p>
    </td></tr>
  </table>
</body></html>`
}

type OrderLine = { title: string; subtitle?: string; quantity: number; total: number }

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("ru-RU", {
      style: "currency",
      currency: currency.toUpperCase(),
      maximumFractionDigits: 0,
    }).format(amount)
  } catch {
    // An unknown currency code must not cost the customer their receipt.
    return `${Math.round(amount)} ${currency.toUpperCase()}`
  }
}

/** Receipt layout: the same frame as `layout`, with a line-item table. */
function orderLayout(input: {
  heading: string
  intro: string
  lines: OrderLine[]
  currency: string
  shipping: { label: string; amount: number | null } | null
  address: string
  total: number
  link: string
  cta: string
}): string {
  const rows = input.lines
    .map(
      (line) => `<tr>
        <td style="padding:8px 0;border-bottom:1px solid #f0ede8;font-size:14px">${escapeHtml(
          line.title
        )}${
          line.subtitle
            ? `<br><span style="font-size:12px;color:#8a8279">${escapeHtml(line.subtitle)}</span>`
            : ""
        }</td>
        <td style="padding:8px 0;border-bottom:1px solid #f0ede8;font-size:14px;text-align:right;white-space:nowrap;color:#4a453f">${
          line.quantity
        } × ${escapeHtml(formatMoney(line.total / Math.max(1, line.quantity), input.currency))}</td>
      </tr>`
    )
    .join("")

  const shippingRow = input.shipping
    ? `<tr><td style="padding:8px 0;font-size:14px;color:#4a453f">${escapeHtml(
        input.shipping.label
      )}</td><td style="padding:8px 0;font-size:14px;text-align:right;white-space:nowrap;color:#4a453f">${escapeHtml(
        input.shipping.amount == null
          ? "по тарифу"
          : formatMoney(input.shipping.amount, input.currency)
      )}</td></tr>`
    : ""

  return `<!doctype html>
<html lang="ru"><body style="margin:0;background:#f4f2ee;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#1c1a17">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e2ded7">
    <tr><td style="padding:28px 32px">
      <p style="margin:0 0 24px;font-size:11px;letter-spacing:.28em;text-transform:uppercase;color:#8a8279">${escapeHtml(
        BRAND
      )}</p>
      <h1 style="margin:0 0 12px;font-size:20px;font-weight:600">${escapeHtml(input.heading)}</h1>
      <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#4a453f">${escapeHtml(
        input.intro
      )}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px">
        ${rows}
        ${shippingRow}
        <tr><td style="padding:12px 0 0;font-size:15px;font-weight:600">Итого</td><td style="padding:12px 0 0;font-size:15px;font-weight:600;text-align:right;white-space:nowrap">${escapeHtml(
          formatMoney(input.total, input.currency)
        )}</td></tr>
      </table>
      ${
        input.address
          ? `<p style="margin:20px 0 0;font-size:13px;line-height:1.6;color:#8a8279">${escapeHtml(
              input.address
            )}</p>`
          : ""
      }
      <p style="margin:24px 0 0"><a href="${escapeHtml(
        input.link
      )}" style="display:inline-block;padding:12px 22px;background:#1c1a17;color:#fff;text-decoration:none;font-size:13px;letter-spacing:.12em;text-transform:uppercase">${escapeHtml(
        input.cta
      )}</a></p>
    </td></tr>
  </table>
</body></html>`
}

function orderPlain(input: {
  heading: string
  intro: string
  lines: OrderLine[]
  currency: string
  shipping: { label: string; amount: number | null } | null
  address: string
  total: number
  link: string
}): string {
  const lines = input.lines
    .map(
      (l) =>
        `- ${l.title}${l.subtitle ? ` (${l.subtitle})` : ""} — ${l.quantity} × ${formatMoney(
          l.total / Math.max(1, l.quantity),
          input.currency
        )}`
    )
    .join("\n")
  const shipping = input.shipping
    ? `\n${input.shipping.label}: ${
        input.shipping.amount == null
          ? "по тарифу"
          : formatMoney(input.shipping.amount, input.currency)
      }`
    : ""
  return `${input.heading}\n\n${input.intro}\n\n${lines}${shipping}\nИтого: ${formatMoney(
    input.total,
    input.currency
  )}${input.address ? `\n\n${input.address}` : ""}\n\n${input.link}`
}

/** Status letter: the stage, plus whatever the buyer needs to collect the parcel. */
function statusLayout(input: {
  heading: string
  intro: string
  facts: [string, string][]
  link: string
  cta: string
}): string {
  const rows = input.facts
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 0;font-size:13px;color:#8a8279;width:38%">${escapeHtml(
          label
        )}</td><td style="padding:6px 0;font-size:14px;color:#1c1a17">${escapeHtml(
          value
        )}</td></tr>`
    )
    .join("")
  const table = rows
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;border-top:1px solid #e2ded7">${rows}</table>`
    : ""
  return `<!doctype html>
<html lang="ru"><body style="margin:0;background:#f4f2ee;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#1c1a17">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e2ded7">
    <tr><td style="padding:28px 32px">
      <p style="margin:0 0 24px;font-size:11px;letter-spacing:.28em;text-transform:uppercase;color:#8a8279">${escapeHtml(
        BRAND
      )}</p>
      <h1 style="margin:0 0 12px;font-size:20px;font-weight:600">${escapeHtml(
        input.heading
      )}</h1>
      <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#4a453f">${escapeHtml(
        input.intro
      )}</p>
      ${table}
      <p style="margin:0"><a href="${escapeHtml(
        input.link
      )}" style="display:inline-block;padding:12px 22px;background:#1c1a17;color:#fff;text-decoration:none;font-size:13px;letter-spacing:.12em;text-transform:uppercase">${escapeHtml(
        input.cta
      )}</a></p>
    </td></tr>
  </table>
</body></html>`
}

/** Build the letter for a template id. Unknown ids fall back to a plain link. */
export function renderTemplate(
  template: string,
  data: Record<string, unknown>
): RenderedEmail {
  const link = String(data.link ?? "")

  switch (template) {
    case "customer-email-verify": {
      const heading = "Подтвердите email"
      const body =
        "Перейдите по ссылке, чтобы подтвердить адрес и открыть личный кабинет с историей заказов. Ссылка действует 24 часа."
      return {
        subject: `${BRAND} — подтверждение email`,
        text: `${heading}\n\n${body}\n\n${link}`,
        html: layout(heading, body, link, "Подтвердить email"),
      }
    }
    case "customer-email-change": {
      const heading = "Подтвердите новый email"
      const body =
        "Перейдите по ссылке, чтобы привязать этот адрес к вашему аккаунту. Ссылка действует 24 часа."
      return {
        subject: `${BRAND} — смена email`,
        text: `${heading}\n\n${body}\n\n${link}`,
        html: layout(heading, body, link, "Подтвердить email"),
      }
    }
    case "customer-password-reset": {
      const heading = "Сброс пароля"
      const body =
        "Перейдите по ссылке, чтобы задать новый пароль. Если вы не запрашивали сброс, просто проигнорируйте это письмо."
      return {
        subject: `${BRAND} — сброс пароля`,
        text: `${heading}\n\n${body}\n\n${link}`,
        html: layout(heading, body, link, "Задать новый пароль"),
      }
    }
    case "order-status":
    case "order-status-internal": {
      const internal = template === "order-status-internal"
      const displayId = String(data.displayId ?? "")
      const stageLabel = String(data.stageLabel ?? "Статус обновлён")
      const heading = `Заказ №${displayId}: ${stageLabel.toLowerCase()}`
      const freeDelivery =
        internal && data.freeDeliveryCode
          ? ` · Доставка за счёт LONSO (вкладыш ${String(data.freeDeliveryCode)})`
          : ""
      const intro = internal
        ? `${String(data.customer ?? "")} — ${String(data.contact ?? "")}${freeDelivery}`.trim()
        : String(data.intro ?? "")
      const facts: [string, string][] = []
      const carrier = String(data.carrier ?? "")
      const pickupPoint = String(data.pickupPoint ?? "")
      const trackingNumber = String(data.trackingNumber ?? "")
      const trackingUrl = String(data.trackingUrl ?? "")
      facts.push(["Статус", stageLabel])
      if (carrier) facts.push(["Доставка", carrier])
      if (pickupPoint) facts.push(["Пункт выдачи", pickupPoint])
      if (trackingNumber) facts.push(["Трек-номер", trackingNumber])
      if (trackingUrl) facts.push(["Отслеживание", trackingUrl])
      const plain = facts
        .map(([label, value]) => `${label}: ${value}`)
        .join("\n")
      return {
        subject: `${BRAND} — заказ №${displayId}: ${stageLabel.toLowerCase()}`,
        text: `${heading}\n\n${intro}\n\n${plain}\n\n${link}`,
        html: statusLayout({
          heading,
          intro,
          facts,
          link: internal ? link : trackingUrl || link,
          cta: internal
            ? "Открыть заказ"
            : trackingUrl
              ? "Отследить заказ"
              : "Посмотреть заказ",
        }),
      }
    }
    case "support-reply": {
      const heading = "Ответ на ваш вопрос"
      const answer = String(data.answer ?? "")
      // The answer itself goes in the letter: most buyers read the reply in
      // the mail and never come back to the widget unless they want to write
      // again — which is what the link is for.
      return {
        subject: `${BRAND} — ответ на ваш вопрос`,
        text: `${heading}\n\n${answer}\n\n${link}`,
        html: layout(heading, answer, link, "Ответить в чате"),
      }
    }
    case "support-question": {
      const from = String(data.from ?? "Гость")
      const page = String(data.page ?? "")
      const question = String(data.question ?? "")
      const heading = `Вопрос от ${from}`
      const body = page ? `${question}\n\nСтраница: ${page}` : question
      return {
        subject: `${BRAND} — вопрос от покупателя`,
        text: `${heading}\n\n${body}\n\n${link}`,
        html: layout(heading, body, link, "Ответить"),
      }
    }
    case "order-confirmation":
    case "order-placed-internal": {
      const internal = template === "order-placed-internal"
      const displayId = String(data.displayId ?? "")
      const currency = String(data.currency ?? "RUB")
      const lines = (Array.isArray(data.lines) ? data.lines : []) as OrderLine[]
      const shipping = (data.shipping ?? null) as
        | { label: string; amount: number | null }
        | null
      const address = String(data.address ?? "")
      const total = Number(data.total ?? 0)
      const paid = Boolean(data.paid)
      const heading = internal
        ? `Новый заказ №${displayId}${paid ? " — оплачен картой" : ""}`
        : `Заказ №${displayId} ${paid ? "оплачен" : "принят"}`
      const freeDelivery =
        internal && data.freeDeliveryCode
          ? ` · Доставка за счёт LONSO (вкладыш ${String(data.freeDeliveryCode)})`
          : ""
      const intro = internal
        ? `${String(data.customer ?? "")} — ${String(data.contact ?? "")}${freeDelivery}`.trim()
        : paid
          ? "Оплата получена, кассовый чек банк отправил отдельным письмом. Менеджер свяжется с вами, чтобы подтвердить пункт выдачи."
          : "Заказ принят, оплата пока не произведена. Оплатить картой или по QR можно на странице заказа — кнопка ниже. Или дождитесь менеджера: он подтвердит пункт выдачи и пришлёт реквизиты."
      const shared = { heading, intro, lines, currency, shipping, address, total, link }
      return {
        subject: internal
          ? `${BRAND} — новый заказ №${displayId}`
          : `${BRAND} — заказ №${displayId}`,
        text: orderPlain(shared),
        html: orderLayout({
          ...shared,
          cta: internal ? "Открыть заказ" : "Посмотреть заказ",
        }),
      }
    }
    default: {
      const heading = BRAND
      const body = "Ссылка по вашему запросу:"
      return {
        subject: BRAND,
        text: `${body}\n\n${link}`,
        html: layout(heading, body, link, "Открыть"),
      }
    }
  }
}
