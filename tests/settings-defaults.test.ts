import { describe, expect, it } from "vitest";
import { createStore, sanitizeLink, sanitizeProfile, sanitizeProjects, sanitizeSettings } from "@/lib/kv";
import { DEFAULT_FEATURES, DEFAULT_PROFILE, DEFAULT_SETTINGS } from "@/lib/types";
import { pickLocalized } from "@/lib/localized";
import { featureOn } from "@/lib/features";
import { FakeKv } from "./helpers/fake-kv";

describe("settings defaults and legacy KV", () => {
  it("fills advanced flags when the stored object has none", () => {
    const settings = sanitizeSettings({ theme: "minimal", colorMode: "light", darkMode: false });
    expect(settings.advancedMode).toBe(false);
    expect(settings.features).toEqual(DEFAULT_FEATURES);
    expect(settings.font).toBe("system");
    expect(settings.colorMode).toBe("light");
    expect(settings.theme).toBe("minimal");
  });

  it("keeps an explicit advanced configuration", () => {
    const settings = sanitizeSettings({
      advancedMode: true,
      font: "maple",
      features: { nav: true, projects: true, font: false },
    });
    expect(settings.advancedMode).toBe(true);
    expect(settings.font).toBe("maple");
    expect(settings.features.nav).toBe(true);
    expect(settings.features.projects).toBe(true);
    expect(settings.features.longBio).toBe(false);
    expect(settings.features.social).toBe(false);
    expect(featureOn(settings, "nav")).toBe(true);
    expect(featureOn(settings, "font")).toBe(false);
    expect(featureOn({ ...settings, advancedMode: false }, "nav")).toBe(false);
  });

  it("rejects an unknown font id", () => {
    expect(sanitizeSettings({ font: "comic-sans" as never }).font).toBe("system");
  });

  it("reads a legacy settings row from KV", async () => {
    const kv = new FakeKv();
    kv.seed(
      "settings",
      JSON.stringify({ theme: "aurora", colorMode: "dark", locale: "en", darkMode: true }),
    );
    const settings = await createStore(kv.asNamespace()).getSettings();
    expect(settings.theme).toBe("aurora");
    expect(settings.colorMode).toBe("dark");
    expect(settings.locale).toBe("en");
    expect(settings.advancedMode).toBe(false);
    expect(settings.features).toEqual(DEFAULT_SETTINGS.features);
    expect(settings.font).toBe("system");
  });

  it("reads a legacy profile and link without the new fields", async () => {
    const kv = new FakeKv();
    kv.seed(
      "profile",
      JSON.stringify({
        name: "Ada",
        username: "ada",
        bio: "hi",
        avatar: "",
        location: "",
        email: "",
      }),
    );
    kv.seed(
      "links",
      JSON.stringify([
        { id: "1", title: "Site", url: "https://example.com", icon: "link", order: 0, enabled: true },
      ]),
    );
    const store = createStore(kv.asNamespace());
    const profile = await store.getProfile();
    expect(profile.name).toBe("Ada");
    expect(profile.avatarShape).toBe("circle");
    expect(profile.bioLong).toBe("");
    expect(profile.bioLongZh).toBe("");
    expect(profile.bioLongEn).toBe("");
    const links = await store.getLinks();
    expect(links[0]?.social).toBe(false);
    expect(sanitizeLink({ title: "A", url: "https://example.com" }).social).toBe(false);
    expect(sanitizeLink({ title: "A", url: "https://example.com", social: true }).social).toBe(true);
    const folded = sanitizeProfile({ ...DEFAULT_PROFILE, name: "Ada", bioLong: "hello" });
    expect(folded.bioLong).toBe("");
    expect(folded.bioLongEn).toBe("hello");
    expect(folded.bioLongZh).toBe("");
    expect(sanitizeProfile({ ...DEFAULT_PROFILE, avatarShape: "square" }).avatarShape).toBe("square");
    expect(sanitizeProfile({ ...DEFAULT_PROFILE }).avatarShape).toBe("circle");
  });

  it("falls back across bilingual fields", () => {
    expect(pickLocalized("主", "", "", "en", false)).toBe("主");
    expect(pickLocalized("主", "中文", "English", "en", false)).toBe("主");
    expect(pickLocalized("主", "中文", "English", "en", true)).toBe("English");
    expect(pickLocalized("主", "中文", "", "en", true)).toBe("中文");
    expect(pickLocalized("主", "", "", "en", true)).toBe("主");
    expect(pickLocalized("主", "中文", "English", "zh-CN", true)).toBe("中文");
    expect(pickLocalized("主", "  ", "English", "zh-CN", true)).toBe("English");
  });

  it("keeps a project from a legacy category list and drops an http logo", () => {
    const doc = sanitizeProjects({
      categories: [null, "bad", { id: "c1", name: "Apps", order: 1 }],
      items: [
        {
          id: "p1",
          categoryId: "missing",
          name: "One",
          logo: "http://cdn.example/a.png",
          website: "javascript:alert(1)",
          github: "https://github.com/acme/widget",
        },
      ],
    });
    expect(doc).not.toHaveProperty("categories");
    expect(doc.items).toHaveLength(1);
    expect(doc.items[0]).not.toHaveProperty("categoryId");
    expect(doc.items[0]?.name).toBe("One");
    expect(doc.items[0]?.logo).toBe("");
    expect(doc.items[0]?.website).toBe("");
    expect(doc.items[0]?.github).toBe("https://github.com/acme/widget");
  });
});
