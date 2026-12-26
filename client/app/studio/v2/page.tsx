import type { Metadata } from "next";

// Keep shared preview URLs working without indexing a duplicate of /studio.
export const metadata: Metadata = {
  title: "3D-примерка ручек LONSO · V2",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export const dynamic = "force-dynamic";

export { default } from "../page";
