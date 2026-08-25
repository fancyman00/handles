import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ path: string[] }> };

export async function GET(request: Request, { params }: Props) {
  const { path } = await params;
  if (!path?.length || path.some((part) => !part || part === "." || part === "..")) {
    return NextResponse.json({ message: "Invalid asset path." }, { status: 400 });
  }

  const backend = (
    process.env.MEDUSA_STORE_API_URL ??
    process.env.MEDUSA_BACKEND_URL ??
    "http://localhost:9000"
  ).replace(/\/$/, "");
  const assetPath = path.map(encodeURIComponent).join("/");
  const upstream = await fetch(`${backend}/static/uploads/${assetPath}`, {
    // Always revalidate against Medusa so replaced GLBs/textures show up.
    cache: "no-store",
  });

  if (!upstream.ok || !upstream.body) {
    return NextResponse.json(
      { message: "Asset not found." },
      { status: upstream.status }
    );
  }

  const headers = new Headers();
  headers.set(
    "Content-Type",
    upstream.headers.get("content-type") ?? "application/octet-stream"
  );
  const length = upstream.headers.get("content-length");
  if (length) headers.set("Content-Length", length);
  const etag = upstream.headers.get("etag");
  if (etag) headers.set("ETag", etag);
  const lastModified = upstream.headers.get("last-modified");
  if (lastModified) headers.set("Last-Modified", lastModified);
  // Short cache + revalidate so finish GLB replacements are visible.
  headers.set("Cache-Control", "public, max-age=60, must-revalidate");

  // Honour conditional requests from the browser when possible.
  const ifNoneMatch = request.headers.get("if-none-match");
  if (etag && ifNoneMatch && ifNoneMatch === etag) {
    return new Response(null, { status: 304, headers });
  }

  return new Response(upstream.body, {
    status: 200,
    headers,
  });
}
