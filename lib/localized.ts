import type { Locale } from "./types";

function filled(value: string | null | undefined): string {
  if (typeof value !== "string") return "";
  return value.trim() ? value : "";
}

const CJK_RE = /[\u3400-\u9FFF\uF900-\uFAFF]/;

/**
 * Fold a retired primary field into Chinese or English.
 * Runs only when both language sides are empty, so a filled side is never overwritten.
 * CJK goes to Chinese. Mostly Latin text goes to English. Anything else goes to Chinese.
 */
export function foldLegacyBody(primary: string, zh: string, en: string): { zh: string; en: string } {
  if (zh || en || !primary) return { zh, en };
  if (CJK_RE.test(primary)) return { zh: primary, en };
  const latin = primary.match(/[A-Za-z]/g);
  if (latin && latin.length >= 2) return { zh, en: primary };
  return { zh: primary, en };
}

/**
 * Visitor text from the two language sides only.
 * Bilingual off prefers Chinese, then English.
 * Bilingual on prefers the visitor locale, then the other side.
 */
export function pickPair(
  zh: string | null | undefined,
  en: string | null | undefined,
  locale: Locale,
  bilingual: boolean,
): string {
  const z = filled(zh);
  const e = filled(en);
  if (!bilingual) return z || e;
  if (locale === "en") return e || z;
  return z || e;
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
