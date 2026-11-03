import { HANDLES_COLOR_LABELS } from "./constants"

/**
 * A finish with no photo of its own would show the product cover on order
 * lines — often a handle of another colour. Such variants get a drawn swatch
 * in their own colour instead, served by `/finish-swatches/<id>.svg`.
 */

/** Same tones as the storefront's FINISHES. */
const FINISH_TONES: Record<string, { base: string; light: string; ink: string }> = {
  "matte-black-premium": { base: "#101113", light: "#2a2c30", ink: "#1b1c1f" },
  "matte-black": { base: "#111214", light: "#3a3d42", ink: "#1b1c1f" },
  "matte-gold": { base: "#c89b48", light: "#ecd29a", ink: "#5b4214" },
  "brushed-silver": { base: "#b8bec2", light: "#eef1f3", ink: "#3b4146" },
  "matte-white": { base: "#e6e4dd", light: "#fbfaf6", ink: "#55524a" },
}

export const isSwatchFinish = (finish: string) => finish in FINISH_TONES

export function finishSwatchUrl(finish: string): string | null {
  if (!isSwatchFinish(finish)) return null
  const backend = (process.env.MEDUSA_BACKEND_URL || process.env.VITE_BACKEND_URL || "").replace(/\/$/, "")
  return `${backend}/finish-swatches/${finish}.svg`
}

const escapeXml = (text: string) =>
  text.replace(/[<>&"]/g, (ch) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[ch]!)

export function finishSwatchSvg(finish: string): string | null {
  const tone = FINISH_TONES[finish]
  if (!tone) return null
  const label = escapeXml(HANDLES_COLOR_LABELS[finish] ?? finish)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="${tone.light}"/><stop offset="0.45" stop-color="${tone.base}"/><stop offset="1" stop-color="${tone.base}"/>
</linearGradient></defs>
<rect width="400" height="400" fill="#f4f3ef"/>
<rect x="56" y="150" width="288" height="44" rx="22" fill="url(#g)" stroke="#00000022" stroke-width="2"/>
<rect x="92" y="192" width="22" height="34" rx="6" fill="${tone.base}" stroke="#00000022" stroke-width="2"/>
<rect x="286" y="192" width="22" height="34" rx="6" fill="${tone.base}" stroke="#00000022" stroke-width="2"/>
<text x="200" y="300" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="26" fill="${tone.ink}">${label}</text>
</svg>`
}
