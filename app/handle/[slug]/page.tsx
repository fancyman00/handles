import { HANDLES, getHandle } from "@/lib/handles";
import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/sections/ProductDetail";
import { DICT } from "@/lib/i18n/dict";

export function generateStaticParams() {
  return HANDLES.map((h) => ({ slug: h.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const h = getHandle(slug);
  if (!h) return { title: "Not found" };
  const enHandles = DICT.en.handles as Record<string, string>;
  return {
    title: `${h.name} — LONSO`,
    description: enHandles[`${h.slug}-d`] ?? "",
  };
}

export default async function HandlePage({ params }: Props) {
  const { slug } = await params;
  const handle = getHandle(slug);
  if (!handle) notFound();
  return <ProductDetail handle={handle} />;
}
