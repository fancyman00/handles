import { HeroSection } from "@/components/sections/HeroSection";
import { MarqueeStrip } from "@/components/MarqueeStrip";
import { FeaturedGrid } from "@/components/sections/FeaturedGrid";
import { ManifestoSection } from "@/components/sections/ManifestoSection";
import { ProcessSection } from "@/components/sections/ProcessSection";
import { StudioCTASection } from "@/components/sections/StudioCTASection";
import { ArchiveSection } from "@/components/sections/ArchiveSection";
import { FinishLibrary } from "@/components/sections/FinishLibrary";
import { getCatalogHandles } from "@/lib/medusa/catalog";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function Home() {
  const handles = await getCatalogHandles();

  return (
    <>
      <HeroSection handles={handles} />
      <MarqueeStrip
        items={[
          "Unlacquered Brass",
          "Oil-rubbed Bronze",
          "Hand-hammered Copper",
          "Verdigris Oxide",
          "Patinated Iron",
          "Ceramic Bone",
        ]}
        accent="brass"
      />
      <FeaturedGrid handles={handles} />
      <ManifestoSection />
      <FinishLibrary handles={handles} />
      <ProcessSection />
      <StudioCTASection handles={handles} />
      <ArchiveSection handles={handles} />
    </>
  );
}
