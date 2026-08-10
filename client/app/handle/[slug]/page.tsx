import { getCatalogHandleBySlug, getCatalogHandles } from "@/lib/medusa/catalog";
import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/sections/ProductDetail";
import { DICT } from "@/lib/i18n/dict";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const h = await getCatalogHandleBySlug(slug);
  if (!h) return { title: "Not found" };
  const enHandles = DICT.en.handles as Record<string, string>;
  const fromDict = enHandles[`${h.slug}-d`];
  const description =
    (fromDict && fromDict.trim()) ||
    (h.description?.trim() ? h.description.replace(/<[^>]*>/g, " ").trim() : "");
  return {
    title: `${h.name} — LONSO`,
    description: description.slice(0, 160),
  };
}

export default async function HandlePage({ params }: Props) {
  const { slug } = await params;
  const [handle, allHandles] = await Promise.all([
    getCatalogHandleBySlug(slug),
    getCatalogHandles(),
  ]);
  if (!handle) notFound();
  return <ProductDetail handle={handle} allHandles={allHandles} />;
}
