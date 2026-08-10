import { Studio } from "@/components/sections/Studio";
import { getCatalogHandles } from "@/lib/medusa/catalog";

export const metadata = {
  title: "Studio — LONSO",
  description:
    "The LONSO 3D studio. Place a piece on a cabinet, swap finishes, and export specifications.",
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function StudioPage() {
  const handles = await getCatalogHandles();
  return <Studio handles={handles} />;
}
