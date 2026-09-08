import { AbstractNotificationProviderService } from "@medusajs/framework/utils"
import type {
  ProviderSendNotificationDTO,
  ProviderSendNotificationResultsDTO,
} from "@medusajs/framework/types"
import nodemailer, { type Transporter } from "nodemailer"
import { renderTemplate } from "./templates"

export type SmtpOptions = {
  host?: string
  port?: number
  secure?: boolean
  user?: string
  pass?: string
  from?: string
  timeoutMs?: number
}

/**
 * Minimal SMTP e-mail provider. Any mailbox that speaks SMTP works (Yandex 360,
 * Mail.ru for business, Beget, …); credentials come from env, see .env.example.
 */
export default class SmtpNotificationService extends AbstractNotificationProviderService {
  static identifier = "smtp"

  private readonly options: SmtpOptions
  private transporter?: Transporter

  constructor(_container: unknown, options: SmtpOptions) {
    super()
    this.options = options ?? {}
  }

  static validateOptions(options: SmtpOptions) {
    if (!options?.host) {
      throw new Error("SMTP notification provider requires SMTP_HOST")
    }
    if (!options?.from) {
      throw new Error("SMTP notification provider requires SMTP_FROM")
    }
  }

  private client(): Transporter {
    if (!this.transporter) {
      const port = this.options.port ?? 465
      this.transporter = nodemailer.createTransport({
        host: this.options.host,
        port,
        // Implicit TLS on 465, STARTTLS elsewhere.
        secure: this.options.secure ?? port === 465,
        auth: this.options.user
          ? { user: this.options.user, pass: this.options.pass }
          : undefined,
        connectionTimeout: this.options.timeoutMs ?? 15000,
        greetingTimeout: this.options.timeoutMs ?? 15000,
      })
    }
    return this.transporter
  }

  async send(
    notification: ProviderSendNotificationDTO
  ): Promise<ProviderSendNotificationResultsDTO> {
    const rendered = renderTemplate(
      notification.template,
      (notification.data ?? {}) as Record<string, unknown>
    )

    const info = await this.client().sendMail({
      from: this.options.from,
      to: notification.to,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
    })

    return { id: info.messageId }
  }
}
