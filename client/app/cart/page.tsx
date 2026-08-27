import { CartView } from "@/components/cart/CartView";
import { LocalizedPageTitle } from "@/components/LocalizedPageTitle";

export const metadata = {
  title: "Корзина — LONSO",
  description: "Корзина торцевых ручек LONSO. Цена за одну ручку, количество от 1 штуки.",
};

export default function CartPage() {
  return (
    <div className="mx-auto max-w-[1600px] px-6 pb-28 pt-28 md:px-12">
      <LocalizedPageTitle translationKey="cart.title" />
      <CartView />
    </div>
  );
}
