import { createMedusaSdk } from "@/lib/sdk";

export type RobokassaPaymentForm = {
  payment_session_id: string;
  payment_url: string;
  form_fields: Record<string, string>;
};

export async function startRobokassaPayment(cartId: string) {
  return createMedusaSdk().client.fetch<RobokassaPaymentForm>(
    `/store/carts/${cartId}/robokassa-payment`,
    { method: "POST" }
  );
}

export function submitRobokassaForm(form: RobokassaPaymentForm) {
  const element = document.createElement("form");
  element.method = "POST";
  element.action = form.payment_url;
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
