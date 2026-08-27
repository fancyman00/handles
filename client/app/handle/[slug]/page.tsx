import { Suspense } from "react";
import { getCatalogHandleBySlug, getCatalogHandles } from "@/lib/medusa/catalog";
import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/sections/ProductDetail";
import { DICT } from "@/lib/i18n/dict";
import { profileCodeForHandle } from "@/lib/handles";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const h = await getCatalogHandleBySlug(slug);
  if (!h) return { title: "Товар не найден — LONSO" };
  const ruHandles = DICT.ru.handles as Record<string, string>;
  const fromDict = ruHandles[`${h.slug}-d`];
  const description =
    (fromDict && fromDict.trim()) ||
    (h.description?.trim() ? h.description.replace(/<[^>]*>/g, " ").trim() : "");
  const profile = profileCodeForHandle(h);
  return {
    title: `Торцевая ручка LONSO Профиль ${profile} — размеры, цвета и цена за 1 шт.`,
    description: (description || "Торцевая мебельная ручка LONSO, цена за одну штуку.").slice(0, 160),
    openGraph: {
      locale: "ru_RU",
      title: `Торцевая ручка LONSO Профиль ${profile}`,
      description: (description || "Цена за одну ручку. Два профиля, пять покрытий, девять длин.").slice(0, 160),
    },
  };
}

export default async function HandlePage({ params }: Props) {
  const { slug } = await params;
  const [handle, allHandles] = await Promise.all([
    getCatalogHandleBySlug(slug),
    getCatalogHandles(),
  ]);
  if (!handle) notFound();
  return (
    <Suspense>
      <ProductDetail handle={handle} allHandles={allHandles} />
    </Suspense>
  );
}
