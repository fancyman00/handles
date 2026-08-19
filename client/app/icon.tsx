import { ImageResponse } from "next/og";
import { BrandMark } from "@/lib/brand-mark";

export const runtime = "edge";

export function generateImageMetadata() {
  return [
    { contentType: "image/png", size: { width: 32, height: 32 }, id: "32" },
    { contentType: "image/png", size: { width: 48, height: 48 }, id: "48" },
    { contentType: "image/png", size: { width: 192, height: 192 }, id: "192" },
  ];
}

export default function Icon({ id }: { id: string }) {
  const size = Number(id) || 32;
  return new ImageResponse(<BrandMark size={size} />, {
    width: size,
    height: size,
  });
}
