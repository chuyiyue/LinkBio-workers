import { describe, expect, it } from "vitest";
import { applyBackupJson } from "@/lib/backup";
import { createStore, mergeLegacyName } from "@/lib/kv";
import {
  DEFAULT_BACKUP_CONFIG,
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  KV_KEYS,
  type BackupConfig,
  type ProjectsDoc,
} from "@/lib/types";
import { FakeKv } from "./helpers/fake-kv";

function storedConfig(): BackupConfig {
  return {
    ...DEFAULT_BACKUP_CONFIG,
    autoBackup: false,
    webdav: {
      enabled: true,
      url: "https://dav.example.com/linkbio.json",
      username: "ada",
      password: "secret-pass",
    },
    gist: {
      enabled: true,
      token: "ghp_secret",
      gistId: "abc123",
      filename: "linkbio-backup.json",
    },
  };
}

function payload(backup: BackupConfig) {
  return {
    version: 1,
    exportedAt: "2026-01-01T00:00:00.000Z",
    profile: { ...DEFAULT_PROFILE, name: "Restored" },
    links: [],
    settings: { ...DEFAULT_SETTINGS, theme: "minimal" },
    backup: {
      ...backup,
      autoBackup: true,
      webdav: { ...backup.webdav, url: "https://dav.example.com/new.json", password: "" },
      gist: { ...backup.gist, token: "" },
    },
  };
}

describe("backup credential merge", () => {
  it("leaves backup config untouched on remote restore", async () => {
    const store = createStore(new FakeKv().asNamespace());
    const before = storedConfig();
    await store.setBackupConfig(before);

    const result = await applyBackupJson(store, JSON.stringify(payload(before)));
    expect(result.ok).toBe(true);
    expect(await store.getBackupConfig()).toEqual(before);
    expect((await store.getProfile()).name).toBe("Restored");
  });

  it("keeps secrets and applies other backup fields on manual import", async () => {
    const store = createStore(new FakeKv().asNamespace());
    const before = storedConfig();
    await store.setBackupConfig(before);

    await store.importAll(payload(before));
    const after = await store.getBackupConfig();
    expect(after.webdav.password).toBe("secret-pass");
    expect(after.gist.token).toBe("ghp_secret");
    expect(after.webdav.url).toBe("https://dav.example.com/new.json");
    expect(after.autoBackup).toBe(true);
    expect((await store.getProfile()).name).toBe("Restored");
  });
});

const projectsDoc = (): ProjectsDoc => ({
  categories: [{ id: "cat-apps", name: "应用", order: 0 }],
  items: [
    {
      id: "proj-1",
      categoryId: "cat-apps",
      name: "小部件",
      summary: "",
      summaryZh: "一个小部件",
      summaryEn: "A widget",
      logo: "https://cdn.example/logo.png",
      website: "https://example.com/",
      github: "https://github.com/acme/widget",
      enabled: true,
      order: 0,
    },
  ],
});

describe("backup round-trip with projects and advanced fields", () => {
  it("exports and imports projects, long bio, social links, and advanced settings", async () => {
    const source = createStore(new FakeKv().asNamespace());
    await source.setProfile({
      ...DEFAULT_PROFILE,
      name: "Ada",
      bioLong: "# Hello",
      bioLongZh: "中文正文",
      bioLongEn: "English body",
    });
    await source.setLinks([
      {
        id: "gh",
        title: "GitHub",
        url: "https://github.com/acme",
        icon: "github",
        order: 0,
        enabled: true,
        social: true,
      },
    ]);
    await source.setSettings({
      ...DEFAULT_SETTINGS,
      theme: "minimal",
      advancedMode: true,
      font: "serif",
      features: {
        nav: true,
        projects: true,
        longBio: true,
        social: true,
        bilingual: true,
        font: true,
      },
    });
    await source.setProjects(projectsDoc());

    const exported = await source.exportBackup({ includeAnalytics: false });
    expect(exported.version).toBe(1);
    expect(exported.projects?.items[0]?.name).toBe("小部件");
    expect(exported.projects?.categories[0]?.name).toBe("应用");
    expect(JSON.stringify(exported.projects)).not.toContain("nameZh");
    expect(JSON.stringify(exported.projects)).not.toContain("nameEn");
    expect(exported.projects?.items[0]?.summaryZh).toBe("一个小部件");
    expect(exported.projects?.items[0]?.summaryEn).toBe("A widget");
    expect(exported.projects?.items[0]).not.toHaveProperty("summary");
    expect(exported.profile).not.toHaveProperty("bioLong");
    expect(exported.profile.bioLongZh).toBe("中文正文");
    expect(exported.profile.bioLongEn).toBe("English body");
    expect(exported.profile.avatarShape).toBe("circle");
    expect(exported.links[0]?.social).toBe(true);
    expect(exported.settings.advancedMode).toBe(true);
    expect(exported.settings.font).toBe("serif");

    const dest = createStore(new FakeKv().asNamespace());
    await dest.importAll(exported);
    expect(await dest.getProfile()).toMatchObject({
      name: "Ada",
      bioLong: "",
      bioLongZh: "中文正文",
      bioLongEn: "English body",
      avatarShape: "circle",
    });
    expect(await dest.getLinks()).toMatchObject([{ id: "gh", social: true }]);
    const settings = await dest.getSettings();
    expect(settings.advancedMode).toBe(true);
    expect(settings.font).toBe("serif");
    expect(settings.features).toEqual(exported.settings.features);
    expect(await dest.getProjects()).toEqual(projectsDoc());
  });

  it("imports a legacy backup that has no projects key without clearing projects", async () => {
    const store = createStore(new FakeKv().asNamespace());
    await store.setProjects(projectsDoc());
    await store.setProfile({ ...DEFAULT_PROFILE, name: "Keep", bioLong: "stay" });

    const legacy = {
      version: 1,
      exportedAt: "2024-01-01T00:00:00.000Z",
      profile: { ...DEFAULT_PROFILE, name: "Old", bio: "old bio" },
      links: [
        {
          id: "site",
          title: "Site",
          url: "https://example.com",
          icon: "link",
          order: 0,
          enabled: true,
        },
      ],
      settings: { theme: "minimal", colorMode: "light", darkMode: false },
    };

    const result = await applyBackupJson(store, JSON.stringify(legacy));
    expect(result.ok).toBe(true);
    expect(await store.getProjects()).toEqual(projectsDoc());
    expect((await store.getProfile()).name).toBe("Old");
    expect((await store.getLinks())[0]?.social).toBe(false);
    const settings = await store.getSettings();
    expect(settings.theme).toBe("minimal");
    expect(settings.advancedMode).toBe(false);
    expect(settings.font).toBe("system");
  });
});

describe("single project and category names", () => {
  it("prefers a non-empty Chinese name, then English, then the existing name", () => {
    expect(mergeLegacyName({ name: "Primary", nameZh: "中文", nameEn: "English" })).toBe("中文");
    expect(mergeLegacyName({ name: "Primary", nameZh: "  ", nameEn: "English" })).toBe("English");
    expect(mergeLegacyName({ name: "Primary", nameZh: "", nameEn: "" })).toBe("Primary");
    expect(mergeLegacyName({ name: "Primary" })).toBe("Primary");
    expect(mergeLegacyName({ name: "", nameZh: null, nameEn: "Only English" })).toBe("Only English");
    expect(mergeLegacyName({ name: "Safe", nameZh: 12, nameEn: { no: true } })).toBe("Safe");
    expect(mergeLegacyName(null)).toBe("");
  });

  it("reads a legacy KV row into one name and keeps bilingual summaries", async () => {
    const kv = new FakeKv();
    kv.seed(
      KV_KEYS.PROJECTS,
      JSON.stringify({
        categories: [
          { id: "c-zh", name: "Apps", nameZh: "应用", nameEn: "Applications", order: 0 },
          { id: "c-en", name: "Tools", nameZh: "   ", nameEn: "Tools EN", order: 1 },
          { id: "c-keep", name: "Keep Me", nameZh: "", nameEn: "", order: 2 },
        ],
        items: [
          {
            id: "p-zh",
            categoryId: "c-zh",
            name: "Widget",
            nameZh: "小部件",
            nameEn: "Widget",
            summary: "A widget",
            summaryZh: "一个小部件",
            summaryEn: "A widget",
            order: 0,
          },
        ],
      }),
    );
    const doc = await createStore(kv.asNamespace()).getProjects();
    expect(doc.categories.map((cat) => cat.name)).toEqual(["应用", "Tools EN", "Keep Me"]);
    for (const cat of doc.categories) {
      expect(cat).not.toHaveProperty("nameZh");
      expect(cat).not.toHaveProperty("nameEn");
    }
    expect(doc.items[0]).toMatchObject({
      name: "小部件",
      summary: "",
      summaryZh: "一个小部件",
      summaryEn: "A widget",
    });
    expect(doc.items[0]).not.toHaveProperty("nameZh");
    expect(doc.items[0]).not.toHaveProperty("nameEn");
  });

  it("imports an old dual-name backup and exports only one name field", async () => {
    const store = createStore(new FakeKv().asNamespace());
    const legacy = {
      version: 1,
      exportedAt: "2026-06-01T00:00:00.000Z",
      profile: {
        ...DEFAULT_PROFILE,
        name: "Ada",
        bioLong: "# Hello",
        bioLongZh: "中文正文",
        bioLongEn: "English body",
      },
      links: [],
      settings: {
        ...DEFAULT_SETTINGS,
        advancedMode: true,
        features: { ...DEFAULT_SETTINGS.features, bilingual: true },
      },
      projects: {
        categories: [
          { id: "cat-apps", name: "Apps", nameZh: "应用", nameEn: "Apps", order: 0 },
          { id: "cat-blank", name: "Kept", nameZh: "", nameEn: "", order: 1 },
        ],
        items: [
          {
            id: "proj-1",
            categoryId: "cat-apps",
            name: "Widget",
            nameZh: "小部件",
            nameEn: "Widget",
            summary: "A widget",
            summaryZh: "一个小部件",
            summaryEn: "A widget",
            logo: "https://cdn.example/logo.png",
            website: "https://example.com/",
            github: "https://github.com/acme/widget",
            enabled: true,
            order: 0,
          },
          {
            id: "proj-en",
            categoryId: "cat-blank",
            name: "Base",
            nameZh: "",
            nameEn: "English Only",
            summary: "keep",
            summaryZh: "",
            summaryEn: "English summary",
            enabled: true,
            order: 0,
          },
        ],
      },
    };

    const result = await applyBackupJson(store, JSON.stringify(legacy));
    expect(result.ok).toBe(true);
    const stored = await store.getProjects();
    expect(stored.categories.map((cat) => ({ id: cat.id, name: cat.name }))).toEqual([
      { id: "cat-apps", name: "应用" },
      { id: "cat-blank", name: "Kept" },
    ]);
    expect(stored.items.map((item) => item.name)).toEqual(["小部件", "English Only"]);
    expect(stored.items[0]).toMatchObject({ summary: "", summaryZh: "一个小部件", summaryEn: "A widget" });
    expect(stored.items[1]).toMatchObject({ summary: "", summaryZh: "", summaryEn: "English summary" });
    const profile = await store.getProfile();
    expect(profile.bioLong).toBe("");
    expect(profile.bioLongZh).toBe("中文正文");
    expect(profile.bioLongEn).toBe("English body");

    const exported = await store.exportBackup({ includeAnalytics: false });
    const raw = JSON.stringify(exported.projects);
    expect(raw).not.toContain("nameZh");
    expect(raw).not.toContain("nameEn");
    expect(exported.projects?.categories[0]?.name).toBe("应用");
    expect(exported.projects?.items[0]?.name).toBe("小部件");
    expect(exported.projects?.items[0]?.summaryZh).toBe("一个小部件");
    expect(exported.projects?.items[0]?.summaryEn).toBe("A widget");
    for (const cat of exported.projects?.categories ?? []) {
      expect(Object.keys(cat)).toEqual(["id", "name", "order"]);
    }
    for (const item of exported.projects?.items ?? []) {
      expect(item).not.toHaveProperty("nameZh");
      expect(item).not.toHaveProperty("nameEn");
      expect(item).toHaveProperty("summaryZh");
      expect(item).toHaveProperty("summaryEn");
    }
  });
});
