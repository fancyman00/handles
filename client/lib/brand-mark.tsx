/** Same L-mark as the original favicon; only the palette follows the new theme. */
export const BRAND_MARK_BG = "#14171a";
export const BRAND_MARK_FG = "#7a8088";

export const BRAND_MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="${BRAND_MARK_BG}"/><path d="M19 16v32h26v-7H27V16z" fill="${BRAND_MARK_FG}"/></svg>`;

export function BrandMark({ size }: { size: number }) {
  const u = size / 64;
  return (
    <div
      style={{
        width: size,
        height: size,
        background: BRAND_MARK_BG,
        borderRadius: 8 * u,
        position: "relative",
        display: "flex",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 19 * u,
          top: 16 * u,
          width: 8 * u,
          height: 32 * u,
          background: BRAND_MARK_FG,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 19 * u,
          top: 41 * u,
          width: 26 * u,
          height: 7 * u,
          background: BRAND_MARK_FG,
        }}
      />
    </div>
  );
}
