import { DeliveryPayment } from "@/components/sections/DeliveryPayment";

export const metadata = {
  title: "Доставка и возврат — LONSO",
  description:
    "Отправка в течение 24 часов, бесплатная доставка до ПВЗ Яндекс, Ozon и Wildberries, оплата картой на странице банка или по счёту, возврат в течение 7 дней.",
  openGraph: {
    locale: "ru_RU",
    title: "Доставка и возврат — LONSO",
    description:
      "Самовывоз, Ozon, Wildberries и Яндекс Доставка. Оплата картой онлайн или по счёту, возврат в течение 7 дней.",
  },
};

export default function DeliveryPaymentPage() {
  return <DeliveryPayment />;
}
