import { LegalPage } from "@/components/sections/LegalPage";

export const metadata = {
  title: "Возврат и гарантия — LONSO",
  description:
    "Условия возврата и гарантии LONSO публикуются после утверждения. Без заявлений о 30 днях или пожизненном сервисе.",
};

export default function Page() {
  return <LegalPage kind="returns" />;
}
