import { Studio } from "./v2/Studio";
import { getCatalogHandles } from "@/lib/medusa/catalog";

export const metadata = {
  title: "3D-примерка ручек LONSO",
  description:
    "Примерьте ручки LONSO на восьми моделях мебели в четырёх интерьерах. Выберите фасад, покрытие и длину ручки, чтобы рассчитать стоимость комплекта.",
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function StudioPage() {
  const handles = await getCatalogHandles();
  return <Studio handles={handles} />;
}
