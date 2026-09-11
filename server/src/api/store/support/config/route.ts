import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  captchaEnabled,
  captchaSiteKey,
} from "../../../../modules/support-chat/captcha"

/**
 * What the widget must know before it can ask anything. The site key comes
 * from the server rather than a build-time variable, so turning the captcha on
 * for the shop is an env change and a restart — not a storefront rebuild.
 */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  return res.json({
    captcha: captchaEnabled()
      ? { enabled: true, provider: "yandex", site_key: captchaSiteKey() }
      : { enabled: false },
  })
}
