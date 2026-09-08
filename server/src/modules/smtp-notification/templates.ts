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
