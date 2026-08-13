/** Fields for cart retrieve / line-item mutations. */
export const CART_FIELDS =
  "id,email,region_id,currency_code,*items,*items.product,*items.variant,*region,shipping_address,billing_address,*shipping_methods,*promotions,*payment_collection,*payment_collection.payment_sessions,+total,+subtotal,+tax_total,+shipping_total,+item_total,+original_item_total,+discount_total";

export const ORDER_FIELDS =
  "id,display_id,email,status,currency_code,*items,*items.product,*items.variant,total,subtotal,tax_total,shipping_total,shipping_address,created_at";

export function commerceConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL &&
      process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
  );
}
