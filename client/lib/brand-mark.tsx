/**
 * LONSO logo mark for favicons: the folded «L» with its grey drop shadow in a
 * white ring, traced from the brand logo (1920 px artboard coordinates). The
 * LONSO wordmark is left out — it is unreadable at 32 px.
 */
const SHAPES = [
  "M723 463 862 313V957H723Z", // upright
  "M723 975H862V1102Z", // fold
  "M880 975H1138L1276 1102H880Z", // foot
];

const paths = (fill: string) => SHAPES.map((d) => `<path d="${d}" fill="${fill}"/>`).join("");

export const BRAND_MARK_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="426 138 1160 1160">` +
  `<circle cx="1006" cy="718" r="570" fill="#fff" stroke="#000" stroke-width="30"/>` +
  `<g transform="translate(24 20)">${paths("#b0b0b0")}</g>` +
  paths("#000") +
  `</svg>`;

const DATA_URI = `data:image/svg+xml;base64,${btoa(BRAND_MARK_SVG)}`;

/** Raster wrapper for next/og ImageResponse (icon.tsx, apple-icon.tsx). */
export function BrandMark({ size, padded = false }: { size: number; padded?: boolean }) {
  // Apple touch icons are shown as squares with their own rounding: give the
  // circle a white plate instead of transparent corners.
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: padded ? "#fff" : "transparent",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={DATA_URI} width={size} height={size} alt="" />
    </div>
  );
}
