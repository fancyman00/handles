import { AboutPage } from "@/components/sections/AboutPage";

export const metadata = {
  title: "О LONSO — торцевые мебельные ручки",
  description:
    "Российский бренд с двадцатилетним опытом работы с мебелью. Ручки производятся в Китае по спецификации LONSO.",
  openGraph: {
    locale: "ru_RU",
    title: "О LONSO — торцевые мебельные ручки",
    description:
      "Российский бренд. Два профиля, скруглённые торцы, производство по спецификации LONSO.",
  },
};

export default function Page() {
  return <AboutPage />;
}
