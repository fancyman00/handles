import { createMedusaSdk } from "@/lib/sdk";

export type ModulbankPaymentForm = {
  payment_session_id: string;
  payment_url: string;
  form_fields: Record<string, string>;
};

/**
 * Ask the backend for a signed Modulbank form for this cart. Receipt lines
 * are assembled server-side from the cart, so nothing about the sale is
 * trusted from the browser.
 */
export async function startModulbankPayment(cartId: string) {
  const sdk = createMedusaSdk();
  return sdk.client.fetch<ModulbankPaymentForm>(
    `/store/carts/${cartId}/modulbank-payment`,
    { method: "POST" }
  );
}

/**
 * Modulbank has no redirect URL: the browser must POST the signed fields to
 * the bank's payment page. A throwaway form does that as a top-level
 * navigation, so the bank page replaces the checkout and later sends the
 * buyer back to `success_url` / `fail_url`.
 */
export function submitModulbankForm(form: ModulbankPaymentForm) {
  const element = document.createElement("form");
  element.method = "POST";
  element.action = form.payment_url;
  element.acceptCharset = "UTF-8";
  element.style.display = "none";
  for (const [name, value] of Object.entries(form.form_fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    element.appendChild(input);
  }
  document.body.appendChild(element);
  element.submit();
}
