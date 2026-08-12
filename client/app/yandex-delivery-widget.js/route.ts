const UPSTREAM_WIDGET_URL =
  "https://widget-pvz.dostavka.yandex.net/widget.js?v=2";
const UPSTREAM_ORIGIN = "https://widget-pvz.dostavka.yandex.net";

export const dynamic = "force-dynamic";

export async function GET() {
  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(UPSTREAM_WIDGET_URL, {
        cache: "no-store",
        headers: { Accept: "application/javascript" },
      });
      if (!response.ok) {
        throw new Error(`Yandex widget returned HTTP ${response.status}`);
      }

      const source = await response.text();
      if (!source.length) {
        throw new Error("Yandex widget returned an empty response");
      }
      const proxiedSource = source.replaceAll(
        UPSTREAM_ORIGIN,
        "/yandex-delivery-assets"
      );

      return new Response(proxiedSource, {
        headers: {
          "Content-Type": "application/javascript; charset=utf-8",
          "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch (error) {
      lastError = error;
    }
  }

  console.error("Failed to load the Yandex Delivery widget", lastError);
  return new Response("Yandex Delivery widget is temporarily unavailable.", {
    status: 502,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
