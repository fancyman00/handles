import { Studio } from "@/components/sections/Studio";
import { getCatalogHandles } from "@/lib/medusa/catalog";

export const metadata = {
  title: "3D-примерка ручек LONSO",
  description:
    "Примерить торцевую ручку LONSO на мебели в 3D: два профиля и пять покрытий.",
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function StudioPage() {
  const handles = await getCatalogHandles();
  return <Studio handles={handles} />;
}
