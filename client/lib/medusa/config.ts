/** Fields for cart retrieve / line-item mutations. */
export const CART_FIELDS =
  "id,email,customer_id,region_id,currency_code,completed_at,metadata,*items,*items.product,*items.variant,*items.variant.sku,*region,shipping_address,billing_address,*shipping_methods,*promotions,*payment_collection,*payment_collection.payment_sessions,+total,+subtotal,+tax_total,+shipping_total,+item_total,+original_item_total,+discount_total";

export const ORDER_FIELDS =
  "id,display_id,email,status,currency_code,*items,*items.product,*items.variant,total,subtotal,tax_total,shipping_total,shipping_address,created_at";

/** Runtime-first so Docker can inject the key without relying on a baked NEXT_PUBLIC value. */
export function getMedusaPublishableKey(): string {
  return (
    process.env.MEDUSA_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY?.trim() ||
    ""
  );
}

export function commerceConfigured(): boolean {
  const backend =
    process.env.MEDUSA_STORE_API_URL ||
    process.env.MEDUSA_BACKEND_URL ||
    process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL;
  return Boolean(backend && getMedusaPublishableKey());
}
