import { describe, expect, it } from "vitest";
import { createStore, sanitizeSettings } from "@/lib/kv";
import { resolveThemeId, THEME_IDS } from "@/lib/themes";
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, KV_KEYS } from "@/lib/types";
import { FakeKv } from "./helpers/fake-kv";

const RETIRED = ["liquid-glass", "firecrawl", "anthropic"] as const;
const KEPT = ["minimal", "aurora", "md3", "nodeseek", "qtcool", "xandroid", "tiktok"] as const;

describe("retired theme fallback", () => {
  it.each(RETIRED)("reads KV theme %s as minimal and exports minimal", async (theme) => {
    const kv = new FakeKv();
    kv.seed(KV_KEYS.SETTINGS, JSON.stringify({ ...DEFAULT_SETTINGS, theme }));
    const store = createStore(kv.asNamespace());
    expect((await store.getSettings()).theme).toBe("minimal");
    const exported = await store.exportBackup({ includeAnalytics: false });
    expect(exported.settings.theme).toBe("minimal");
    expect(JSON.stringify(exported)).not.toContain(theme);
    expect(resolveThemeId(theme, "aurora")).toBe("minimal");
    expect(resolveThemeId(undefined, theme)).toBe("minimal");
  });

  it.each(RETIRED)("imports a backup whose theme is %s as minimal without throwing", async (theme) => {
    const store = createStore(new FakeKv().asNamespace());
    await expect(
      store.importAll({
        profile: { ...DEFAULT_PROFILE, name: "Old" },
        links: [],
        settings: { ...DEFAULT_SETTINGS, theme },
      }),
    ).resolves.toBeUndefined();
    expect((await store.getSettings()).theme).toBe("minimal");
    const exported = await store.exportBackup({ includeAnalytics: false });
    expect(exported.settings.theme).toBe("minimal");
    expect(JSON.stringify(exported)).not.toContain(theme);
  });

  it.each(KEPT)("does not rewrite kept theme %s on sanitize, read, import, or export", async (theme) => {
    expect(sanitizeSettings({ ...DEFAULT_SETTINGS, theme }).theme).toBe(theme);
    expect(resolveThemeId(theme, "liquid-glass")).toBe(theme);

    const kv = new FakeKv();
    kv.seed(KV_KEYS.SETTINGS, JSON.stringify({ ...DEFAULT_SETTINGS, theme }));
    const store = createStore(kv.asNamespace());
    expect((await store.getSettings()).theme).toBe(theme);
    expect((await store.exportBackup({ includeAnalytics: false })).settings.theme).toBe(theme);

    const imported = createStore(new FakeKv().asNamespace());
    await imported.importAll({
      profile: DEFAULT_PROFILE,
      links: [],
      settings: { ...DEFAULT_SETTINGS, theme },
    });
    expect((await imported.getSettings()).theme).toBe(theme);
    expect((await imported.exportBackup({ includeAnalytics: false })).settings.theme).toBe(theme);
  });

  it("maps the old liquid-glass alias and leaves unknown ids for the registry fallback", () => {
    expect(sanitizeSettings({ theme: "ios27" }).theme).toBe("minimal");
    expect(resolveThemeId("ios27", "aurora")).toBe("minimal");
    expect(sanitizeSettings({ theme: "old" }).theme).toBe("old");
    expect(resolveThemeId("old", "aurora")).toBe("aurora");
    expect(sanitizeSettings({ theme: "" }).theme).toBe("");
    expect(resolveThemeId("nodeseek", "firecrawl")).toBe("nodeseek");
    expect([...THEME_IDS].sort()).toEqual([...KEPT].sort());
  });
});
