import { HeroSection } from "@/components/sections/HeroSection";
import { MarqueeStrip } from "@/components/MarqueeStrip";
import { FeaturedGrid } from "@/components/sections/FeaturedGrid";
import { ManifestoSection } from "@/components/sections/ManifestoSection";
import { ProcessSection } from "@/components/sections/ProcessSection";
import { StudioCTASection } from "@/components/sections/StudioCTASection";
import { ArchiveSection } from "@/components/sections/ArchiveSection";
import { FinishLibrary } from "@/components/sections/FinishLibrary";

export default function Home() {
  return (
    <>
      <HeroSection />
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
      <FeaturedGrid />
      <ManifestoSection />
      <FinishLibrary />
      <ProcessSection />
      <StudioCTASection />
      <ArchiveSection />
    </>
  );
}
