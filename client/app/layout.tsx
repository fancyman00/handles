import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { CursorHalo } from "@/components/CursorHalo";
import { ChatWidget } from "@/components/support/ChatWidget";
import { I18nProvider } from "@/lib/i18n/provider";
import { CartProvider } from "@/lib/cart/context";
import { AuthProvider } from "@/lib/auth/context";

export const metadata: Metadata = {
  title: "Премиальные торцевые мебельные ручки LONSO — официальный сайт",
  description:
    "Премиальные торцевые ручки LONSO: два профиля, девять длин и пять покрытий. Точная геометрия, скруглённые торцы, цена за одну ручку от 1 штуки.",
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
    locale: "ru_RU",
    title: "Премиальные торцевые мебельные ручки LONSO — официальный сайт",
    description:
      "Премиальные торцевые ручки: два профиля, девять длин и пять покрытий. Российский бренд, производство по спецификации LONSO, заказ от 1 штуки.",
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
    <html lang="ru" suppressHydrationWarning>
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
          <AuthProvider>
            <CartProvider>
              <CursorHalo />
              <ChatWidget />
              <Nav />
              <main className="relative">{children}</main>
              <Footer />
            </CartProvider>
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
