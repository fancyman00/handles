const UPSTREAM_ORIGIN = "https://widget-pvz.dostavka.yandex.net";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

async function proxyRequest(request: Request, context: RouteContext) {
  const { path } = await context.params;
  const safePath = path.map(encodeURIComponent).join("/");
  const query = new URL(request.url).search;
  const upstreamUrl = `${UPSTREAM_ORIGIN}/${safePath}${query}`;
  const requestBody =
    request.method === "GET" || request.method === "HEAD"
      ? undefined
      : await request.arrayBuffer();
  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(upstreamUrl, {
        method: request.method,
        body: requestBody,
        cache: "no-store",
        headers: {
          Accept: request.headers.get("accept") || "*/*",
          "Content-Type":
            request.headers.get("content-type") || "application/json",
          Origin: UPSTREAM_ORIGIN,
          Referer: `${UPSTREAM_ORIGIN}/`,
        },
      });
      if (!response.ok) {
        const details = await response.text();
        return new Response(details, {
          status: response.status,
          headers: {
            "Content-Type":
              response.headers.get("content-type") || "text/plain; charset=utf-8",
          },
        });
      }

      const contentType =
        response.headers.get("content-type") || "application/octet-stream";
      const isText =
        contentType.includes("javascript") || contentType.includes("text/css");
      const body = isText
        ? (await response.text()).replaceAll(
            UPSTREAM_ORIGIN,
            "/yandex-delivery-assets"
          )
        : await response.arrayBuffer();

      return new Response(body, {
        headers: {
          "Content-Type": contentType,
          "Cache-Control":
            request.method === "GET"
              ? "public, max-age=86400, stale-while-revalidate=604800"
              : "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch (error) {
      lastError = error;
    }
  }

  console.error(`Failed to load Yandex widget asset: ${safePath}`, lastError);
  return new Response("Yandex Delivery asset is temporarily unavailable.", {
    status: 502,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

export const GET = proxyRequest;
export const POST = proxyRequest;
