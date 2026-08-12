import { CheckoutFlow } from "@/components/checkout/CheckoutFlow";
import { LocalizedPageTitle } from "@/components/LocalizedPageTitle";

export const metadata = {
  title: "Checkout — LONSO",
  description: "Complete your order.",
};

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-[1600px] px-6 pb-28 pt-28 md:px-12">
      <LocalizedPageTitle translationKey="checkout.title" />
      <CheckoutFlow />
    </div>
  );
}
