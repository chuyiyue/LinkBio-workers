import type { FontId, Settings } from "./types";
import { featureOn } from "./features";

/** Stylesheets with @font-face rules. Loaded only for the active webfont. */
const FONT_STYLESHEETS: Record<Exclude<FontId, "system">, string> = {
  maple: "/fonts/maple.css",
  sans: "/fonts/sans.css",
  serif: "/fonts/serif.css",
};

/**
 * Family stacks. CJK slices live on LB Sans / LB Serif via unicode-range.
 * Glyphs outside those slices fall through to the system fonts listed after.
 * Maple Mono is Latin-only; Han text uses the system fallback.
 */
const STACKS: Record<Exclude<FontId, "system">, string> = {
  maple: '"Maple Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", monospace',
  sans: '"LB Sans", ui-sans-serif, system-ui, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
  serif: '"LB Serif", ui-serif, Georgia, "Songti SC", "Noto Serif CJK SC", "Source Han Serif SC", serif',
};

/** Font applied on the public page. System (or the feature off) returns null so CSS stays untouched. */
export function activeFontFamily(settings: Settings): string | null {
  if (!featureOn(settings, "font")) return null;
  if (settings.font === "system") return null;
  return STACKS[settings.font] ?? null;
}

/** Stylesheet for the active webfont. Null keeps the page on the system font. */
export function activeFontStylesheet(settings: Settings): string | null {
  if (!activeFontFamily(settings)) return null;
  if (settings.font === "system") return null;
  return FONT_STYLESHEETS[settings.font] ?? null;
}
