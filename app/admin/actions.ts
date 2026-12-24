"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  backupConfigFromForm,
  restoreFromGist,
  restoreFromWebDav,
  runBackup,
  scheduleBackup,
} from "@/lib/backup";
import { getAdminUi } from "@/lib/admin-ui";
import { translateBackupError } from "@/lib/backup-i18n";
import { isAdminSession } from "@/lib/auth";
import { getRequestPrefs, getSettings } from "@/lib/data";
import { getEnv, getStore } from "@/lib/env";
import { flashErr, flashOk, setFlashCookie } from "@/lib/flash";
import { createT } from "@/lib/i18n";
import {
  clientIpFromHeaders,
  sanitizeLink,
  sanitizeProfile,
  sanitizeSettings,
  stripForbiddenSecrets,
} from "@/lib/kv";
import {
  constantTimeEqual,
  createSessionToken,
  getSessionCookieName,
} from "@/lib/session";
import {
  CSRF_COOKIE,
  CSRF_FIELD,
  generateCsrfToken,
  isSecureRequestFromHeaders,
  validateCsrf,
} from "@/lib/security";
import type { LinkItem } from "@/lib/types";
import { resolveThemeId } from "@/lib/themes";

async function tSite() {
  try {
    const ui = await getAdminUi();
    return ui.t;
  } catch {
    const settings = await getSettings();
    const { locale } = await getRequestPrefs(settings);
    return createT(locale);
  }
}

async function requireCsrf(formData: FormData) {
  const jar = await cookies();
  const cookieToken = jar.get(CSRF_COOKIE)?.value || null;
  const formToken = String(formData.get(CSRF_FIELD) || "");
  if (!validateCsrf(cookieToken, formToken)) {
    return false;
  }
  return true;
}

/** Session + CSRF for mutating admin actions. Login/logout skip this. */
async function requireWrite(formData: FormData, failPath: string): Promise<void> {
  if (!(await isAdminSession())) redirect("/admin/login");
  const t = await tSite();
  if (!(await requireCsrf(formData))) {
    await flashRedirect(failPath, flashErr(t("admin.error.csrf")));
  }
}

async function isSecure() {
  const h = await headers();
  return isSecureRequestFromHeaders(h);
}

/** Set one-shot flash then redirect (no ?msg= in the URL). */
async function flashRedirect(path: string, message: string): Promise<never> {
  await setFlashCookie(message);
  redirect(path);
}

function revalidatePublic() {
  revalidatePath("/");
  revalidatePath("/projects");
}

export async function loginAction(formData: FormData) {
  const store = await getStore();
  const env = await getEnv();
  const t = await tSite();
  const h = await headers();
  const ip = clientIpFromHeaders(h);

  if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) {
    await flashRedirect("/admin/login", flashErr(t("admin.login.error.noPassword")));
  }

  const lock = await store.checkLoginRateLimit(ip);
  if (lock !== null) {
    await flashRedirect(
      "/admin/login",
      flashErr(t("admin.login.error.rateLimit", { minutes: lock })),
    );
  }

  if (!(await requireCsrf(formData))) {
    await flashRedirect("/admin/login", flashErr(t("admin.login.error.csrf")));
  }

  const password = String(formData.get("password") || "");
  const ok = await constantTimeEqual(password, env.ADMIN_PASSWORD);
  if (!ok) {
    await store.recordLoginFailure(ip);
    await flashRedirect("/admin/login", flashErr(t("admin.login.error.password")));
  }

  await store.clearLoginRateLimit(ip);
  const token = await createSessionToken(env.SESSION_SECRET);
  const jar = await cookies();
  const sec = await isSecure();
  jar.set(getSessionCookieName(), token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
    secure: sec,
  });
  jar.set(CSRF_COOKIE, generateCsrfToken(), {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 86400,
    secure: sec,
  });
  redirect("/admin");
}

export async function logoutAction(formData: FormData) {
  if (!(await requireCsrf(formData))) {
    redirect("/admin");
  }
  const jar = await cookies();
  jar.set(getSessionCookieName(), "", {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 0,
    secure: await isSecure(),
  });
  redirect("/admin/login");
}

export async function saveProfileAction(formData: FormData) {
  await requireWrite(formData, "/admin/profile");
  const t = await tSite();
  const store = await getStore();
  const current = await store.getProfile();
  await store.setProfile(
    sanitizeProfile({
      ...current,
      name: String(formData.get("name") || ""),
      username: String(formData.get("username") || ""),
      bio: String(formData.get("bio") || ""),
      avatar: String(formData.get("avatar") || ""),
      location: String(formData.get("location") || ""),
      email: String(formData.get("email") || ""),
      bioLong:
        formData.get("longBioPresent") === "1"
          ? String(formData.get("bioLong") || "")
          : current.bioLong,
      bioLongZh:
        formData.get("bilingualPresent") === "1"
          ? String(formData.get("bioLongZh") || "")
          : current.bioLongZh,
      bioLongEn:
        formData.get("bilingualPresent") === "1"
          ? String(formData.get("bioLongEn") || "")
          : current.bioLongEn,
    }),
  );
  revalidatePublic();
  await scheduleBackup(store);
  await flashRedirect("/admin/profile", flashOk(t("admin.profile.saved")));
}

export async function saveSettingsAction(formData: FormData) {
  await requireWrite(formData, "/admin/theme");
  const t = await tSite();
  const store = await getStore();
  const env = await getEnv();
  const current = await store.getSettings();
  const next = sanitizeSettings({
    ...current,
    theme: resolveThemeId(String(formData.get("theme") || ""), env.DEFAULT_THEME),
    accentColor: String(formData.get("accentColor") || ""),
    background: String(formData.get("background") || ""),
    colorMode: String(formData.get("colorMode") || "") as never,
    themeColorMode: String(formData.get("themeColorMode") || "") as never,
    customColor: String(formData.get("customColor") || ""),
    locale: String(formData.get("locale") || "") as never,
    showFooter: formData.get("showFooter") === "1",
    footerMode: String(formData.get("footerMode") || "") as never,
    footerText: String(formData.get("footerText") || ""),
  });
  await store.setSettings(next);
  revalidatePublic();
  await scheduleBackup(store);
  // Admin UI language follows visitor cookie (toolbar), not site default locale.
  await flashRedirect("/admin/theme", flashOk(t("admin.theme.saved")));
}

export async function addLinkAction(formData: FormData) {
  await requireWrite(formData, "/admin/links");
  const t = await tSite();
  const store = await getStore();
  const links = await store.getLinks();
  const maxOrder = links.reduce((m, l) => Math.max(m, l.order), -1);
  const item = sanitizeLink(
    {
      id: crypto.randomUUID(),
      title: String(formData.get("title") || ""),
      url: String(formData.get("url") || ""),
      icon: String(formData.get("icon") || "link"),
      order: maxOrder + 1,
      enabled: formData.get("enabled") === "1",
      social: formData.get("socialPresent") === "1" && formData.get("social") === "1",
    },
    maxOrder + 1,
  );
  if (!item.url) {
    await flashRedirect("/admin/links/new", flashErr(t("admin.links.invalidUrl")));
  }
  links.push(item);
  await store.setLinks(links);
  revalidatePublic();
  await scheduleBackup(store);
  await flashRedirect("/admin/links", flashOk(t("admin.links.added")));
}

/** Update title/url/icon/enabled by id; keep order and id unchanged. */
export async function updateLinkAction(formData: FormData) {
  await requireWrite(formData, "/admin/links");
  const t = await tSite();
  const id = String(formData.get("id") || "").trim();
  if (!id) {
    await flashRedirect("/admin/links", flashErr(t("admin.links.notFound")));
  }
  const store = await getStore();
  const links = await store.getLinks();
  const idx = links.findIndex((l) => l.id === id);
  if (idx < 0) {
    await flashRedirect("/admin/links", flashErr(t("admin.links.notFound")));
  }
  const prev = links[idx]!;
  const next = sanitizeLink(
    {
      id: prev.id,
      title: String(formData.get("title") || ""),
      url: String(formData.get("url") || ""),
      icon: String(formData.get("icon") || prev.icon || "link"),
      order: prev.order,
      enabled: formData.get("enabled") === "1",
      social:
        formData.get("socialPresent") === "1" ? formData.get("social") === "1" : prev.social,
    },
    prev.order,
  );
  // sanitizeLink may regenerate id — force preserve
  next.id = prev.id;
  next.order = prev.order;
  if (!next.url) {
    await flashRedirect(
      `/admin/links/${encodeURIComponent(id)}`,
      flashErr(t("admin.links.invalidUrl")),
    );
  }
  links[idx] = next;
  await store.setLinks(links);
  revalidatePublic();
  await scheduleBackup(store);
  await flashRedirect("/admin/links", flashOk(t("admin.links.savedEdit")));
}

export async function deleteLinkAction(formData: FormData) {
  await requireWrite(formData, "/admin/links");
  const t = await tSite();
  const id = String(formData.get("id") || "");
  const store = await getStore();
  const links = (await store.getLinks()).filter((l) => l.id !== id);
  await store.setLinks(links.map((l, i) => ({ ...l, order: i })));
  await store.deleteLinkClicks(id).catch(() => {
    /* deleting the link still succeeds if the counter key cannot be removed */
  });
  revalidatePublic();
  await scheduleBackup(store);
  await flashRedirect("/admin/links", flashOk(t("admin.links.deleted")));
}

export async function toggleLinkAction(formData: FormData) {
  await requireWrite(formData, "/admin/links");
  const t = await tSite();
  const id = String(formData.get("id") || "");
  const store = await getStore();
  const links = await store.getLinks();
  await store.setLinks(links.map((l) => (l.id === id ? { ...l, enabled: !l.enabled } : l)));
  revalidatePublic();
  await scheduleBackup(store);
  await flashRedirect("/admin/links", flashOk(t("admin.links.updated")));
}

export async function reorderLinkAction(formData: FormData) {
  await requireWrite(formData, "/admin/links");
  const t = await tSite();
  const id = String(formData.get("id") || "");
  const dir = Number(formData.get("dir") || 0) as -1 | 1;
  const store = await getStore();
  const links = (await store.getLinks()).sort((a, b) => a.order - b.order);
  const idx = links.findIndex((l) => l.id === id);
  if (idx < 0) redirect("/admin/links");
  const swap = idx + dir;
  if (swap < 0 || swap >= links.length) redirect("/admin/links");
  const tmp = links[idx]!;
  links[idx] = links[swap]!;
  links[swap] = tmp;
  const normalized: LinkItem[] = links.map((l, i) => ({ ...l, order: i }));
  await store.setLinks(normalized);
  revalidatePublic();
  await scheduleBackup(store);
  await flashRedirect("/admin/links", flashOk(t("admin.links.reordered")));
}

export async function importDataAction(formData: FormData) {
  await requireWrite(formData, "/admin/data");
  const t = await tSite();
  const raw = String(formData.get("json") || "");
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const data = stripForbiddenSecrets(parsed);
    const store = await getStore();
    await store.importAll({
      profile: data.profile as never,
      links: data.links as never,
      settings: data.settings as never,
      analytics: data.analytics as never,
      backup: data.backup as never,
      projects: data.projects as never,
    });
    revalidatePublic();
    await scheduleBackup(store);
    await flashRedirect("/admin/data", flashOk(t("admin.data.imported")));
  } catch {
    await flashRedirect("/admin/data", flashErr(t("admin.data.invalidJson")));
  }
}

export async function saveBackupConfigAction(formData: FormData) {
  await requireWrite(formData, "/admin/data");
  const t = await tSite();
  const store = await getStore();
  const next = backupConfigFromForm(formData);
  // Preserve password/token if form left blank (browser may not re-send secrets)
  const prev = await store.getBackupConfig();
  if (!String(formData.get("webdavPassword") || "") && prev.webdav.password) {
    next.webdav.password = prev.webdav.password;
  }
  if (!String(formData.get("gistToken") || "") && prev.gist.token) {
    next.gist.token = prev.gist.token;
  }
  await store.setBackupConfig(next);
  await flashRedirect("/admin/data", flashOk(t("admin.backup.configSaved")));
}

export async function runBackupNowAction(formData: FormData) {
  await requireWrite(formData, "/admin/data");
  const t = await tSite();
  const store = await getStore();
  const result = await runBackup(store, { source: "manual", force: true });
  if (result.ok) {
    if (result.error) {
      await flashRedirect(
        "/admin/data",
        flashOk(
          t("admin.backup.runOkPartial", {
            details: translateBackupError(t, result.error),
          }),
        ),
      );
    }
    await flashRedirect("/admin/data", flashOk(t("admin.backup.runOk")));
  }
  await flashRedirect(
    "/admin/data",
    flashErr(translateBackupError(t, result.error) || t("admin.backup.runFail")),
  );
}

export async function restoreWebDavAction(formData: FormData) {
  await requireWrite(formData, "/admin/data");
  const t = await tSite();
  const store = await getStore();
  const result = await restoreFromWebDav(store);
  if (result.ok) {
    revalidatePublic();
    await flashRedirect("/admin/data", flashOk(t("admin.backup.restoreOk")));
  }
  await flashRedirect(
    "/admin/data",
    flashErr(translateBackupError(t, result.error) || t("admin.backup.restoreFail")),
  );
}

export async function restoreGistAction(formData: FormData) {
  await requireWrite(formData, "/admin/data");
  const t = await tSite();
  const store = await getStore();
  const result = await restoreFromGist(store);
  if (result.ok) {
    revalidatePublic();
    await flashRedirect("/admin/data", flashOk(t("admin.backup.restoreOk")));
  }
  await flashRedirect(
    "/admin/data",
    flashErr(translateBackupError(t, result.error) || t("admin.backup.restoreFail")),
  );
}

export async function saveAdvancedAction(formData: FormData) {
  await requireWrite(formData, "/admin/advanced");
  const t = await tSite();
  const store = await getStore();
  const current = await store.getSettings();
  const features = { ...current.features };
  if (formData.get("featuresPresent") === "1") {
    features.nav = formData.get("featureNav") === "1";
    features.projects = formData.get("featureProjects") === "1";
    features.longBio = formData.get("featureLongBio") === "1";
    features.social = formData.get("featureSocial") === "1";
    features.bilingual = formData.get("featureBilingual") === "1";
    features.font = formData.get("featureFont") === "1";
  }
  const font =
    formData.get("fontPresent") === "1" ? String(formData.get("font") || "") : current.font;
  await store.setSettings(
    sanitizeSettings({
      ...current,
      advancedMode: formData.get("advancedMode") === "1",
      features,
      font: font as never,
    }),
  );
  revalidatePublic();
  await scheduleBackup(store);
  await flashRedirect("/admin/advanced", flashOk(t("admin.advanced.saved")));
}

function bilingualPatch(formData: FormData, currentZh: string, currentEn: string) {
  if (formData.get("bilingualPresent") !== "1") {
    return { zh: currentZh, en: currentEn };
  }
  return {
    zh: String(formData.get("textZh") || ""),
    en: String(formData.get("textEn") || ""),
  };
}

export async function saveCategoryAction(formData: FormData) {
  const id = String(formData.get("id") || "").trim();
  const failPath = id ? `/admin/projects/categories/${encodeURIComponent(id)}` : "/admin/projects/categories/new";
  await requireWrite(formData, failPath);
  const t = await tSite();
  const store = await getStore();
  const doc = await store.getProjects();
  const name = String(formData.get("name") || "");
  if (!name.trim()) {
    await flashRedirect(failPath, flashErr(t("admin.projects.nameRequired")));
  }
  if (!id) {
    const order = doc.categories.reduce((max, cat) => Math.max(max, cat.order), -1) + 1;
    doc.categories.push({
      id: crypto.randomUUID(),
      name,
      nameZh: formData.get("bilingualPresent") === "1" ? String(formData.get("textZh") || "") : "",
      nameEn: formData.get("bilingualPresent") === "1" ? String(formData.get("textEn") || "") : "",
      order,
    });
  } else {
    const idx = doc.categories.findIndex((cat) => cat.id === id);
    if (idx < 0) await flashRedirect("/admin/projects", flashErr(t("admin.projects.categoryNotFound")));
    const prev = doc.categories[idx]!;
    const extra = bilingualPatch(formData, prev.nameZh, prev.nameEn);
    doc.categories[idx] = { ...prev, name, nameZh: extra.zh, nameEn: extra.en };
  }
  await store.setProjects(doc);
  revalidatePublic();
  await scheduleBackup(store);
  await flashRedirect(
    "/admin/projects",
    flashOk(id ? t("admin.projects.categorySaved") : t("admin.projects.categoryAdded")),
  );
}

export async function deleteCategoryAction(formData: FormData) {
  await requireWrite(formData, "/admin/projects");
  const t = await tSite();
  const id = String(formData.get("id") || "");
  const store = await getStore();
  const doc = await store.getProjects();
  const categories = doc.categories
    .filter((cat) => cat.id !== id)
    .map((cat, index) => ({ ...cat, order: index }));
  const items = doc.items.filter((item) => item.categoryId !== id);
  await store.setProjects({ categories, items });
  revalidatePublic();
  await scheduleBackup(store);
  await flashRedirect("/admin/projects", flashOk(t("admin.projects.categoryDeleted")));
}

export async function reorderCategoryAction(formData: FormData) {
  await requireWrite(formData, "/admin/projects");
  const t = await tSite();
  const id = String(formData.get("id") || "");
  const dir = Number(formData.get("dir") || 0);
  const store = await getStore();
  const doc = await store.getProjects();
  const categories = [...doc.categories].sort((a, b) => a.order - b.order);
  const idx = categories.findIndex((cat) => cat.id === id);
  const swap = idx + dir;
  if (idx < 0 || swap < 0 || swap >= categories.length) redirect("/admin/projects");
  const tmp = categories[idx]!;
  categories[idx] = categories[swap]!;
  categories[swap] = tmp;
  await store.setProjects({
    ...doc,
    categories: categories.map((cat, index) => ({ ...cat, order: index })),
  });
  revalidatePublic();
  await scheduleBackup(store);
  await flashRedirect("/admin/projects", flashOk(t("admin.projects.reordered")));
}

export async function saveProjectAction(formData: FormData) {
  const id = String(formData.get("id") || "").trim();
  const failPath = id ? `/admin/projects/${encodeURIComponent(id)}` : "/admin/projects/new";
  await requireWrite(formData, failPath);
  const t = await tSite();
  const store = await getStore();
  const doc = await store.getProjects();
  if (!doc.categories.length) {
    await flashRedirect("/admin/projects", flashErr(t("admin.projects.needCategory")));
  }
  const categoryId = String(formData.get("categoryId") || "");
  if (!doc.categories.some((cat) => cat.id === categoryId)) {
    await flashRedirect(failPath, flashErr(t("admin.projects.categoryNotFound")));
  }
  const name = String(formData.get("name") || "");
  if (!name.trim()) {
    await flashRedirect(failPath, flashErr(t("admin.projects.nameRequired")));
  }
  if (!id) {
    const siblings = doc.items.filter((item) => item.categoryId === categoryId);
    const order = siblings.reduce((max, item) => Math.max(max, item.order), -1) + 1;
    doc.items.push({
      id: crypto.randomUUID(),
      categoryId,
      name,
      nameZh: formData.get("bilingualPresent") === "1" ? String(formData.get("nameZh") || "") : "",
      nameEn: formData.get("bilingualPresent") === "1" ? String(formData.get("nameEn") || "") : "",
      summary: String(formData.get("summary") || ""),
      summaryZh: formData.get("bilingualPresent") === "1" ? String(formData.get("summaryZh") || "") : "",
      summaryEn: formData.get("bilingualPresent") === "1" ? String(formData.get("summaryEn") || "") : "",
      logo: String(formData.get("logo") || ""),
      website: String(formData.get("website") || ""),
      github: String(formData.get("github") || ""),
      enabled: formData.get("enabled") === "1",
      order,
    });
  } else {
    const idx = doc.items.findIndex((item) => item.id === id);
    if (idx < 0) await flashRedirect("/admin/projects", flashErr(t("admin.projects.notFound")));
    const prev = doc.items[idx]!;
    const keepLang = formData.get("bilingualPresent") !== "1";
    doc.items[idx] = {
      ...prev,
      categoryId,
      name,
      nameZh: keepLang ? prev.nameZh : String(formData.get("nameZh") || ""),
      nameEn: keepLang ? prev.nameEn : String(formData.get("nameEn") || ""),
      summary: String(formData.get("summary") || ""),
      summaryZh: keepLang ? prev.summaryZh : String(formData.get("summaryZh") || ""),
      summaryEn: keepLang ? prev.summaryEn : String(formData.get("summaryEn") || ""),
      logo: String(formData.get("logo") || ""),
      website: String(formData.get("website") || ""),
      github: String(formData.get("github") || ""),
      enabled: formData.get("enabled") === "1",
      order: prev.categoryId === categoryId ? prev.order : doc.items.filter((item) => item.categoryId === categoryId).reduce((max, item) => Math.max(max, item.order), -1) + 1,
    };
  }
  await store.setProjects(doc);
  revalidatePublic();
  await scheduleBackup(store);
  await flashRedirect("/admin/projects", flashOk(id ? t("admin.projects.saved") : t("admin.projects.added")));
}

export async function deleteProjectAction(formData: FormData) {
  await requireWrite(formData, "/admin/projects");
  const t = await tSite();
  const id = String(formData.get("id") || "");
  const store = await getStore();
  const doc = await store.getProjects();
  await store.setProjects({
    ...doc,
    items: doc.items.filter((item) => item.id !== id),
  });
  revalidatePublic();
  await scheduleBackup(store);
  await flashRedirect("/admin/projects", flashOk(t("admin.projects.deleted")));
}

export async function toggleProjectAction(formData: FormData) {
  await requireWrite(formData, "/admin/projects");
  const t = await tSite();
  const id = String(formData.get("id") || "");
  const store = await getStore();
  const doc = await store.getProjects();
  await store.setProjects({
    ...doc,
    items: doc.items.map((item) => (item.id === id ? { ...item, enabled: !item.enabled } : item)),
  });
  revalidatePublic();
  await scheduleBackup(store);
  await flashRedirect("/admin/projects", flashOk(t("admin.projects.updated")));
}

export async function reorderProjectAction(formData: FormData) {
  await requireWrite(formData, "/admin/projects");
  const t = await tSite();
  const id = String(formData.get("id") || "");
  const dir = Number(formData.get("dir") || 0);
  const store = await getStore();
  const doc = await store.getProjects();
  const current = doc.items.find((item) => item.id === id);
  if (!current) redirect("/admin/projects");
  const siblings = doc.items
    .filter((item) => item.categoryId === current.categoryId)
    .sort((a, b) => a.order - b.order);
  const idx = siblings.findIndex((item) => item.id === id);
  const swap = idx + dir;
  if (idx < 0 || swap < 0 || swap >= siblings.length) redirect("/admin/projects");
  const moving = siblings[idx]!;
  const other = siblings[swap]!;
  const orderA = moving.order;
  const orderB = other.order;
  await store.setProjects({
    ...doc,
    items: doc.items.map((item) => {
      if (item.id === moving.id) return { ...item, order: orderB };
      if (item.id === other.id) return { ...item, order: orderA };
      return item;
    }),
  });
  revalidatePublic();
  await scheduleBackup(store);
  await flashRedirect("/admin/projects", flashOk(t("admin.projects.reordered")));
}

export { flashOk, flashErr };
