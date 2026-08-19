/** Russian phone: country 7 + 10 national digits. Accepts +7, 8, 7, or 10-digit national. */

function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

function toNationalDigits(value: string) {
  let digits = digitsOnly(value);
  if (digits.startsWith("7") || digits.startsWith("8")) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
}

/** E.164 `+7XXXXXXXXXX`, or null if the number is not a valid RU phone. */
export function parseRuPhone(value: string): string | null {
  const national = toNationalDigits(value);
  if (!/^[3-9]\d{9}$/.test(national)) return null;
  return `+7${national}`;
}

export function isRuPhone(value: string) {
  return parseRuPhone(value) !== null;
}

/** Display mask `+7 999 123-45-67` while typing. */
export function formatRuPhoneInput(value: string) {
  const national = toNationalDigits(value);
  if (!national && !digitsOnly(value) && !value.trim()) return "";

  const a = national.slice(0, 3);
  const b = national.slice(3, 6);
  const c = national.slice(6, 8);
  const d = national.slice(8, 10);
  let out = "+7";
  if (a) out += ` ${a}`;
  if (b) out += ` ${b}`;
  if (c) out += `-${c}`;
  if (d) out += `-${d}`;
  return out;
}
