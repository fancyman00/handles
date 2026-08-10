import { Catalog } from "@/components/sections/Catalog";
import { getCatalogHandles } from "@/lib/medusa/catalog";

export const metadata = {
  title: "Catalogue — LONSO",
  description: "The full archive of Lonso pieces, Spring 2026.",
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CatalogPage() {
  const handles = await getCatalogHandles();
  return <Catalog handles={handles} />;
}
