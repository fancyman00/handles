const CART_ID_KEY = "handles_cart_id";
const ORDER_IDS_KEY = "handles_order_ids";

export function getStoredCartId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(CART_ID_KEY);
}

export function setStoredCartId(id: string) {
  localStorage.setItem(CART_ID_KEY, id);
}

export function clearStoredCartId() {
  localStorage.removeItem(CART_ID_KEY);
}

export function rememberOrderId(orderId: string) {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(ORDER_IDS_KEY);
    const ids: string[] = raw ? (JSON.parse(raw) as string[]) : [];
    if (!ids.includes(orderId)) {
      ids.unshift(orderId);
      localStorage.setItem(ORDER_IDS_KEY, JSON.stringify(ids.slice(0, 20)));
    }
  } catch {
    localStorage.setItem(ORDER_IDS_KEY, JSON.stringify([orderId]));
  }
}

export function getRememberedOrderIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(ORDER_IDS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}
