import { OrderConfirmation } from "@/components/order/OrderConfirmation";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  return { title: `Order ${id.slice(-8)} — LONSO` };
}

export default async function OrderPage({ params }: Props) {
  const { id } = await params;
  return (
    <div className="mx-auto max-w-[1600px] px-6 pb-28 pt-28 md:px-12">
      <OrderConfirmation orderId={id} />
    </div>
  );
}
