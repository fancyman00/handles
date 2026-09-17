import { LegalPage } from "@/components/sections/LegalPage";

export const metadata = {
  title: "Публичная оферта — LONSO",
  description: "Публичная оферта продавца LONSO: реквизиты, порядок заказа, оплаты, доставки и возврата.",
};

export default function Page() {
  return <LegalPage kind="offer" />;
}
