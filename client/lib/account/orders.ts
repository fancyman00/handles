import type { HttpTypes } from "@medusajs/types";
import { createMedusaSdk } from "@/lib/sdk";

export const ORDER_LIST_FIELDS =
  "id,display_id,status,total,currency_code,created_at,email,*items,*shipping_address,*shipping_methods";

/** Server-computed delivery stage — same vocabulary as the Admin panel and the e-mails. */
export type OrderDelivery = {
  stage: string;
  stage_label: string;
  note: string;
  carrier: string;
  delivery_type: "pickup" | "courier" | null;
  pickup_point: { name: string; address: string } | null;
  tracking_number: string;
  tracking_url: string;
  steps: { stage: string; label: string; done: boolean; current: boolean }[];
};

export type CabinetOrder = HttpTypes.StoreOrder & {
  delivery?: OrderDelivery;
};

export async function listMyOrders(): Promise<CabinetOrder[]> {
  const sdk = createMedusaSdk();
  // Custom Cabinet list: scoped to the Customer and gated on the Verified email
  // (Guest Orders sharing the address stay hidden until verification — #4).
  const { orders } = await sdk.client.fetch<{ orders: CabinetOrder[] }>(
    "/store/customers/me/orders"
  );
  return orders;
}

/** Owner-scoped Cabinet detail — refuses another Customer's Order (see #3 route). */
export async function getMyOrder(id: string): Promise<CabinetOrder> {
  const sdk = createMedusaSdk();
  const { order } = await sdk.client.fetch<{ order: CabinetOrder }>(
    `/store/customers/me/orders/${id}`
  );
  return order;
}

/** One-line "how it's received": pickup point label, or courier city + street. */
export function orderDestination(order: CabinetOrder): string {
  const method = order.shipping_methods?.[0];
  const data = (method?.data ?? {}) as Record<string, unknown>;
  const pickupName =
    (data.pickup_point_name as string) ||
    (data.name as string) ||
    (data.address as string);
  if (pickupName) return String(pickupName);

  const addr = order.shipping_address;
  if (addr) {
    return [addr.city, addr.address_1].filter(Boolean).join(", ");
  }
  return method?.name ?? "";
}
