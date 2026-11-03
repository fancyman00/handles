import { createMedusaSdk } from "@/lib/sdk";
import type { RobokassaPaymentForm } from "@/lib/checkout/robokassa";

/** Mirrors `server/src/modules/robokassa-payment/order-payment.ts`. */
export type OrderPaymentState = {
  id: string;
  display_id: number | null;
  total: number;
  currency_code: string;
  paid: boolean;
  /** Can be paid online now (card or SBP QR on Robokassa). */
  payable: boolean;
};

export async function getOrderPaymentState(orderId: string) {
  const { order } = await createMedusaSdk().client.fetch<{ order: OrderPaymentState }>(
    `/store/orders/${encodeURIComponent(orderId)}/robokassa-payment`
  );
  return order;
}

export async function startOrderPayment(orderId: string) {
  return createMedusaSdk().client.fetch<RobokassaPaymentForm>(
    `/store/orders/${encodeURIComponent(orderId)}/robokassa-payment`,
    { method: "POST" }
  );
}
