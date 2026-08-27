import { HomeStage1 } from "@/components/sections/HomeStage1";
import { getCatalogHandles } from "@/lib/medusa/catalog";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function Home() {
  const handles = await getCatalogHandles();
  return <HomeStage1 handles={handles} />;
}
