import { CheckoutFlow } from "@/components/checkout/CheckoutFlow";

export const metadata = {
  title: "Checkout — LONSO",
  description: "Complete your order.",
};

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-[1600px] px-6 pb-28 pt-28 md:px-12">
      <h1 className="mb-12 font-[family-name:var(--font-editorial)] text-5xl italic tracking-tight text-[color:var(--color-bone)] md:text-7xl">
        Checkout
      </h1>
      <CheckoutFlow />
    </div>
  );
}
