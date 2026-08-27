import { LegalPage } from "@/components/sections/LegalPage";

export const metadata = {
  title: "Публичная оферта — LONSO",
  description: "Публичная оферта продавца LONSO. Текст утверждается.",
};

export default function Page() {
  return <LegalPage kind="offer" />;
}
