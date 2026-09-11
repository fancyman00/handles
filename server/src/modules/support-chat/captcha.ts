import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/**
 * Yandex SmartCaptcha guards the one door that is open without a sign-in:
 * opening a support thread. Later messages in a thread are already held by
 * the `visitor_key`, so they are never challenged — a buyer answers the
 * Seller without solving anything.
 *
 * The check is off until both keys are configured, which is what keeps local
 * runs and the integration tests working.
 */
// Read per call, not once at import: the shop turns the captcha on with an env
// change and a restart, and the tests flip it between cases.
function validateUrl(): string {
  return (
    process.env.SUPPORT_CAPTCHA_VALIDATE_URL ||
    "https://smartcaptcha.yandexcloud.net/validate"
  )
}

function timeoutMs(): number {
  return Number(process.env.SUPPORT_CAPTCHA_TIMEOUT_MS || 5000)
}

export function captchaSiteKey(): string | null {
  return process.env.SUPPORT_CAPTCHA_SITE_KEY?.trim() || null
}

function captchaSecret(): string | null {
  return process.env.SUPPORT_CAPTCHA_SECRET?.trim() || null
}

/** Both halves must be configured: a site key alone would challenge and never verify. */
export function captchaEnabled(): boolean {
  return Boolean(captchaSiteKey() && captchaSecret())
}

export type CaptchaResult = { ok: true } | { ok: false; reason: "missing" | "rejected" }

/**
 * Ask Yandex whether this token is good.
 *
 * A token that is absent or explicitly rejected fails the request. An unreachable
 * captcha service does not: the shop would otherwise stop taking questions
 * every time Yandex has a bad minute, and the per-address caps still stand.
 */
export async function verifyCaptcha(
  container: MedusaContainer,
  input: { token: string | null | undefined; ip?: string }
): Promise<CaptchaResult> {
  if (!captchaEnabled()) return { ok: true }

  const token = typeof input.token === "string" ? input.token.trim() : ""
  if (!token) return { ok: false, reason: "missing" }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const params = new URLSearchParams({ secret: captchaSecret()!, token })
  if (input.ip) params.set("ip", input.ip)

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs())
  try {
    const response = await fetch(`${validateUrl()}?${params.toString()}`, {
      signal: controller.signal,
    })
    const payload = (await response.json().catch(() => ({}))) as {
      status?: string
      message?: string
    }

    if (!response.ok) {
      logger.warn(
        `SmartCaptcha validate returned ${response.status}; letting the question through`
      )
      return { ok: true }
    }
    if (payload.status === "ok") return { ok: true }

    logger.info(`SmartCaptcha rejected a token: ${payload.message ?? payload.status}`)
    return { ok: false, reason: "rejected" }
  } catch (error) {
    logger.warn(
      `SmartCaptcha validate failed (${
        error instanceof Error ? error.message : error
      }); letting the question through`
    )
    return { ok: true }
  } finally {
    clearTimeout(timeout)
  }
}
