import { LegalPage } from "@/components/sections/LegalPage";

export const metadata = {
  title: "Политика конфиденциальности — LONSO",
  description: "Политика конфиденциальности LONSO: какие данные обрабатываются, для чего, кому передаются и как отозвать согласие.",
};

export default function Page() {
  return <LegalPage kind="privacy" />;
}
