import type { Metadata } from "next";
import Script from "next/script";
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
  openGraph: {
    title: "LONSO — Atelier of Furniture Hardware",
    description: "Sculptural hardware for architects and the obsessed.",
  },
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
        {process.env.NEXT_PUBLIC_YANDEX_PAY_MERCHANT_ID ? (
          <Script
            src="https://pay.yandex.ru/sdk/v1/pay.js"
            strategy="afterInteractive"
          />
        ) : null}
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
