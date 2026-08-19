import { BRAND_MARK_SVG } from "@/lib/brand-mark";

export function GET() {
  return new Response(BRAND_MARK_SVG, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=3600, must-revalidate",
    },
  });
}
