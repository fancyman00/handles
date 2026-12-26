import type { Metadata } from "next";
import { getCatalogHandles } from "@/lib/medusa/catalog";
import { Studio } from "./Studio";

// Unlisted preview. Public try-on links must continue to point to /studio.
export const metadata: Metadata = {
  title: "3D-примерка ручек LONSO · V2",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export const dynamic = "force-dynamic";

export default async function StudioPreviewPage() {
  const handles = await getCatalogHandles();
  return <Studio handles={handles} />;
}
