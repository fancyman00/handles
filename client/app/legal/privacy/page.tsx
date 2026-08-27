import { LegalPage } from "@/components/sections/LegalPage";

export const metadata = {
  title: "Политика конфиденциальности — LONSO",
  description: "Политика конфиденциальности LONSO. Полный текст будет опубликован после утверждения.",
};

export default function Page() {
  return <LegalPage kind="privacy" />;
}
