import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { CursorHalo } from "@/components/CursorHalo";
import { I18nProvider } from "@/lib/i18n/provider";
import { CartProvider } from "@/lib/cart/context";

export const metadata: Metadata = {
  title: "LONSO — Atelier of Furniture Hardware",
  description:
    "LONSO crafts sculptural hardware for architects and the obsessed. Brass, bronze, oxidised steel — hand-finished, one at a time.",
  icons: {
    icon: [
      { url: "/favicon.ico", type: "image/svg+xml" },
      { url: "/icon/32", sizes: "32x32", type: "image/png" },
      { url: "/icon/48", sizes: "48x48", type: "image/png" },
      { url: "/icon/192", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/apple-icon", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "LONSO — Atelier of Furniture Hardware",
    description: "Sculptural hardware for architects and the obsessed.",
  },
};

export const viewport: Viewport = {
  themeColor: "#e6e8ea",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin=""
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300..700;1,300..700&family=Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,200..900,0..100,0..1;1,9..144,200..900,0..100,0..1&family=Instrument+Serif:ital@0;1&family=Geist:wght@300..700&family=JetBrains+Mono:wght@300..600&family=Manrope:wght@300..700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="grain vignette min-h-screen antialiased">
        <I18nProvider>
          <CartProvider>
            <CursorHalo />
            <Nav />
            <main className="relative">{children}</main>
            <Footer />
          </CartProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
