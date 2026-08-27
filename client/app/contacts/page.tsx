import { ContactsPage } from "@/components/sections/ContactsPage";

export const metadata = {
  title: "Контакты LONSO — помощь с выбором ручек",
  description:
    "Поможем подобрать профиль, длину и покрытие. Телефон +7 961 665 51 88, почта hello@лонсо.рф.",
  openGraph: {
    locale: "ru_RU",
    title: "Контакты LONSO — помощь с выбором ручек",
    description:
      "Пришлите размеры фасада и фотографию мебели — поможем подобрать ручки до заказа.",
  },
};

export default function Page() {
  return <ContactsPage />;
}
