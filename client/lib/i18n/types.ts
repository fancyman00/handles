export const LOCALES = ["en", "ru"] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_META: Record<Locale, { label: string; native: string; flag: string }> = {
  en: { label: "English", native: "EN", flag: "◐" },
  ru: { label: "Русский", native: "RU", flag: "◑" },
};
