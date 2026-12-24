import type { Locale } from "./types";

function filled(value: string | null | undefined): string {
  if (typeof value !== "string") return "";
  return value.trim() ? value : "";
}

/**
 * Pick visitor-facing text.
 * Bilingual off: primary only.
 * Bilingual on: locale copy, then the other language, then primary.
 * A blank copy does not block the fallback.
 */
export function pickLocalized(
  primary: string | null | undefined,
  zh: string | null | undefined,
  en: string | null | undefined,
  locale: Locale,
  bilingual: boolean,
): string {
  const main = filled(primary);
  if (!bilingual) return main;
  const z = filled(zh);
  const e = filled(en);
  if (locale === "en") return e || z || main;
  return z || e || main;
}
