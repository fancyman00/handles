import { DeliveryPayment } from "@/components/sections/DeliveryPayment";

export const metadata = {
  title: "Доставка и возврат — LONSO",
  description:
    "Отправка в течение 24 часов, доставка Ozon и Яндекс, оплата через менеджера. Условия возврата публикуются после утверждения.",
  openGraph: {
    locale: "ru_RU",
    title: "Доставка и возврат — LONSO",
    description:
      "Самовывоз, Ozon и Яндекс Доставка. Оплата согласуется с менеджером после оформления заказа.",
  },
};

export default function DeliveryPaymentPage() {
  return <DeliveryPayment />;
}
