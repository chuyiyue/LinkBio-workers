import { describe, expect, it } from "vitest";
import { applyBackupJson } from "@/lib/backup";
import { createStore } from "@/lib/kv";
import {
  DEFAULT_BACKUP_CONFIG,
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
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
  categories: [
    { id: "cat-apps", name: "Apps", nameZh: "应用", nameEn: "Apps", order: 0 },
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
    expect(exported.projects?.items[0]?.name).toBe("Widget");
    expect(exported.profile.bioLong).toBe("# Hello");
    expect(exported.links[0]?.social).toBe(true);
    expect(exported.settings.advancedMode).toBe(true);
    expect(exported.settings.font).toBe("serif");

    const dest = createStore(new FakeKv().asNamespace());
    await dest.importAll(exported);
    expect(await dest.getProfile()).toMatchObject({
      name: "Ada",
      bioLong: "# Hello",
      bioLongZh: "中文正文",
      bioLongEn: "English body",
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
