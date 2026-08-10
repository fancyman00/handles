import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ path: string[] }> };

export async function GET(_request: Request, { params }: Props) {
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
    cache: "force-cache",
  });

  if (!upstream.ok || !upstream.body) {
    return NextResponse.json(
      { message: "Asset not found." },
      { status: upstream.status }
    );
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "application/octet-stream",
      "Content-Length": upstream.headers.get("content-length") ?? "",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
