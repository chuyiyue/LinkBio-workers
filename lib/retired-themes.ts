/**
 * Visual packs removed on 2026-12-31.
 * Old KV settings and backup imports still name them. `ios27` is the earlier id of liquid-glass.
 * Reads and imports map every one of these to minimal. Unknown ids are left alone.
 */
const RETIRED_THEME_IDS = new Set(["liquid-glass", "firecrawl", "anthropic", "ios27"]);

export function isRetiredThemeId(id: string | undefined | null): boolean {
  return typeof id === "string" && RETIRED_THEME_IDS.has(id);
}

/** Return minimal for a retired pack id. Any other string is unchanged, including "". */
export function mapRetiredThemeId(id: string): string {
  return RETIRED_THEME_IDS.has(id) ? "minimal" : id;
}
