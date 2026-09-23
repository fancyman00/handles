import { LegalPage } from "@/components/sections/LegalPage";

export const metadata = {
  title: "Возврат и гарантия — LONSO",
  description:
    "Порядок оплаты, возврата товара и денег, гарантийные условия LONSO: 7 дней на возврат, возврат средств на карту в течение 10 дней.",
};

export default function Page() {
  return <LegalPage kind="returns" />;
}
