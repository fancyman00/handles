import { AccountView } from "@/components/account/AccountView";

export const metadata = {
  title: "Личный кабинет — LONSO",
  description:
    "Личный кабинет LONSO: заказы, профиль и сохранённые пункты выдачи.",
};

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-[1100px] px-6 pb-28 pt-28 md:px-12">
      <AccountView />
    </div>
  );
}
