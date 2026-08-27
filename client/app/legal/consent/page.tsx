import { LegalPage } from "@/components/sections/LegalPage";

export const metadata = {
  title: "Согласие на обработку персональных данных — LONSO",
  description: "Согласие на обработку персональных данных при заявке на подбор ручек LONSO.",
};

export default function Page() {
  return <LegalPage kind="consent" />;
}
