import { CartView } from "@/components/cart/CartView";

export const metadata = {
  title: "Bag — LONSO",
  description: "Your shopping bag.",
};

export default function CartPage() {
  return (
    <div className="mx-auto max-w-[1600px] px-6 pb-28 pt-28 md:px-12">
      <h1 className="mb-12 font-[family-name:var(--font-editorial)] text-5xl italic tracking-tight text-[color:var(--color-bone)] md:text-7xl">
        Bag
      </h1>
      <CartView />
    </div>
  );
}
