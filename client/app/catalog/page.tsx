import { Suspense } from "react";
import { Catalog } from "@/components/sections/Catalog";
import { getCatalogHandles } from "@/lib/medusa/catalog";

export const metadata = {
  title: "Каталог торцевых ручек LONSO — цена за 1 шт.",
  description:
    "Торцевые мебельные ручки LONSO. Выбирайте профиль, покрытие и общую длину. Все цены на сайте указаны за одну ручку.",
  openGraph: {
    locale: "ru_RU",
    title: "Каталог торцевых ручек LONSO — цена за 1 шт.",
    description:
      "Два профиля, пять покрытий, девять длин. Заказ от одной ручки.",
  },
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CatalogPage() {
  const handles = await getCatalogHandles();
  return (
    <Suspense>
      <Catalog handles={handles} />
    </Suspense>
  );
}
