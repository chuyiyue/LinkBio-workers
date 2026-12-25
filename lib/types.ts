/** Shared domain types for LinkBio-workers */

export interface Profile {
  name: string;
  username: string;
  bio: string;
  avatar: string;
  /** Circle keeps the original mask. Square uses a small radius. */
  avatarShape: AvatarShape;
  location: string;
  email: string;
  /**
   * Retired primary long intro. Readers fold it into `bioLongZh` or `bioLongEn`
   * when both sides are empty, then drop it. New saves and exports omit it.
   */
  bioLong: string;
  bioLongZh: string;
  bioLongEn: string;
}

export interface LinkItem {
  id: string;
  title: string;
  url: string;
  icon: string;
  order: number;
  enabled: boolean;
  /**
   * When true, and advanced mode plus the social-row switch are on,
   * this link renders in the icon row instead of the list.
   * Default false. Same link record — not a second collection.
   */
  social: boolean;
}

/**
 * Footer behaviour on the public page:
 * - default: site name only (or footerText if set)
 * - custom: footerText only (falls back to default if empty)
 * - auth_only: same content, but only when admin is logged in
 * - off: never show footer
 */
export type FooterMode = "default" | "custom" | "auth_only" | "off";

/** Color appearance: follow OS, or force light/dark */
export type ColorMode = "system" | "light" | "dark";

/** Public avatar mask. Missing or unknown values stay circular. */
export type AvatarShape = "circle" | "square";

/** Theme color mode: use theme's own palette, follow system accent, or use a custom color */
export type ThemeColorMode = "default" | "system" | "custom";

/** UI locale for public + admin chrome (user content is not translated) */
export type Locale = "zh-CN" | "en";

/** Public font pack. `system` does not load any webfont. */
export type FontId = "system" | "maple" | "sans" | "serif";

export const FONT_IDS: readonly FontId[] = ["system", "maple", "sans", "serif"];

/**
 * Independent switches inside advanced mode.
 * Ignored on the public site when `advancedMode` is false. Values are still stored.
 */
export interface AdvancedFeatures {
  /** Top navigation (Me / Projects) */
  nav: boolean;
  /** /projects route and project cards */
  projects: boolean;
  /** Long markdown intro on the home page */
  longBio: boolean;
  /** Social icon row for links marked `social` */
  social: boolean;
  /**
   * Use optional zh/en copies of the long bio and project summaries.
   * Project names are a single field and ignore this switch.
   */
  bilingual: boolean;
  /** Apply `settings.font` instead of the system font */
  font: boolean;
}

export interface Settings {
  theme: string;
  /**
   * Preferred color mode. Default `system` follows prefers-color-scheme.
   * Legacy `darkMode` is only used when migrating old KV rows.
   */
  colorMode: ColorMode;
  /**
   * @deprecated Read-only compatibility. Prefer `colorMode`.
   * Still written as a derived mirror for older tools: dark when colorMode==="dark".
   */
  darkMode: boolean;
  /** UI language for SSR chrome (zh-CN | en) */
  locale: Locale;
  accentColor: string;
  /** How the theme's primary/accent palette is chosen. */
  themeColorMode: ThemeColorMode;
  /** User-selected primary color for `themeColorMode === "custom"`. */
  customColor: string;
  background: string;
  /** Master switch; false hides footer regardless of footerMode */
  showFooter: boolean;
  /** How footer is rendered when showFooter is true */
  footerMode: FooterMode;
  /** Custom footer text (plain text; HTML-escaped). Empty → site name */
  footerText: string;
  /**
   * Master switch for the advanced public layout.
   * False keeps the original minimal page. Feature data is retained.
   */
  advancedMode: boolean;
  features: AdvancedFeatures;
  /** Selected font pack. Applied only when advanced mode and `features.font` are on. */
  font: FontId;
}

export interface Analytics {
  pageViews: number;
  linkClicks: Record<string, number>;
  lastUpdated: string;
}

export interface SiteData {
  profile: Profile;
  links: LinkItem[];
  settings: Settings;
  analytics: Analytics;
}

/**
 * Names are one `name` string. Older rows may still store `nameZh` / `nameEn`;
 * readers fold those into `name` and do not keep the pair.
 * Summaries are `summaryZh` / `summaryEn`. A retired `summary` is folded into one
 * side when both are empty, then omitted from new saves and exports.
 * `categoryId` on older items is ignored. Readers keep the item and drop the field.
 */
export interface ProjectItem {
  id: string;
  name: string;
  summary: string;
  summaryZh: string;
  summaryEn: string;
  /** https logo URL. Empty hides the image. */
  logo: string;
  website: string;
  /** GitHub repo URL, preferably https://github.com/owner/repo */
  github: string;
  enabled: boolean;
  order: number;
}

/**
 * Project cards in display order.
 * Older rows and backups may include `categories` plus per-item `categoryId`.
 * Readers keep every item, fold the old grouped sequence into `order`, and drop
 * those fields. New saves and exports omit them.
 */
export interface ProjectsDoc {
  items: ProjectItem[];
}

/** Optional remote backup — credentials stored in KV as plain text (user-configured). */
export interface WebDavBackupConfig {
  /** Independent switch; can run with Gist in parallel */
  enabled: boolean;
  /** Full WebDAV file URL (e.g. https://dav.example.com/remote.php/dav/files/u/linkbio.json) */
  url: string;
  username: string;
  /** Plaintext password / app password */
  password: string;
}

export interface GistBackupConfig {
  enabled: boolean;
  /** GitHub personal access token with gist scope */
  token: string;
  /** Empty on first run → create private gist and persist id */
  gistId: string;
  /** File name inside the gist */
  filename: string;
}

export interface BackupConfig {
  /** After profile/links/settings writes, schedule remote push */
  autoBackup: boolean;
  /** Minimum seconds between automatic backups (manual always allowed) */
  minIntervalSec: number;
  /** Include analytics counters in remote payload */
  includeAnalytics: boolean;
  webdav: WebDavBackupConfig;
  gist: GistBackupConfig;
}

/** Last backup run (separate KV key so config form saves do not wipe status). */
export interface BackupState {
  lastAttemptAt: string;
  lastSuccessAt: string;
  lastOk: boolean;
  lastError: string;
  /** Targets that succeeded on last run, e.g. ["webdav","gist"] */
  lastTargets: string[];
  lastSource: "auto" | "manual" | "";
}

/**
 * Portable backup JSON (local download / remote push / import).
 * Never includes ADMIN_PASSWORD, SESSION_SECRET, or other env secrets.
 */
export interface BackupPayload {
  version: 1;
  exportedAt: string;
  profile: Profile;
  links: LinkItem[];
  settings: Settings;
  analytics?: Analytics;
  /**
   * Projects document. Absent on backups exported before projects existed.
   * Import leaves the stored projects untouched when this key is missing.
   */
  projects?: ProjectsDoc;
  /** Optional remote backup config (may contain user-entered tokens in plain text) */
  backup?: BackupConfig;
}

/** KV key names */
export const KV_KEYS = {
  PROFILE: "profile",
  LINKS: "links",
  SETTINGS: "settings",
  /** Legacy single-blob analytics (migrated on read) */
  ANALYTICS: "analytics",
  /** Split counters — fewer lost updates under concurrent writes */
  ANALYTICS_PV: "analytics:pv",
  ANALYTICS_CLICK_PREFIX: "analytics:click:",
  ANALYTICS_UPDATED: "analytics:updated",
  /** Login rate-limit: rate:login:<ip> */
  RATE_LOGIN_PREFIX: "rate:login:",
  /** Optional backup config (WebDAV / Gist) */
  BACKUP_CONFIG: "backup:config",
  /** Last backup attempt status */
  BACKUP_STATE: "backup:state",
  /** Project cards */
  PROJECTS: "projects",
} as const;

export const DEFAULT_PROFILE: Profile = {
  name: "Your Name",
  username: "username",
  bio: "Write a short bio about yourself.",
  avatar: "",
  avatarShape: "circle",
  location: "",
  email: "",
  bioLong: "",
  bioLongZh: "",
  bioLongEn: "",
};

export const DEFAULT_FEATURES: AdvancedFeatures = {
  nav: false,
  projects: false,
  longBio: false,
  social: false,
  bilingual: false,
  font: false,
};

export const DEFAULT_PROJECTS: ProjectsDoc = {
  items: [],
};

export const DEFAULT_LINKS: LinkItem[] = [
  {
    id: "link-github",
    title: "GitHub",
    url: "https://github.com",
    icon: "github",
    order: 0,
    enabled: true,
    social: false,
  },
  {
    id: "link-website",
    title: "Website",
    url: "https://example.com",
    icon: "globe",
    order: 1,
    enabled: true,
    social: false,
  },
];

export const DEFAULT_SETTINGS: Settings = {
  /**
   * Visual pack id (src/themes/<id>).
   * Empty string = no KV override → use env.DEFAULT_THEME, then fallback theme id.
   */
  theme: "",
  colorMode: "system",
  darkMode: false,
  locale: "zh-CN",
  accentColor: "#6366f1",
  themeColorMode: "default",
  customColor: "#6366f1",
  background: "",
  showFooter: true,
  footerMode: "default",
  footerText: "",
  advancedMode: false,
  features: { ...DEFAULT_FEATURES },
  font: "system",
};

export const DEFAULT_ANALYTICS: Analytics = {
  pageViews: 0,
  linkClicks: {},
  lastUpdated: new Date(0).toISOString(),
};

export const DEFAULT_BACKUP_CONFIG: BackupConfig = {
  autoBackup: false,
  minIntervalSec: 300,
  includeAnalytics: true,
  webdav: {
    enabled: false,
    url: "",
    username: "",
    password: "",
  },
  gist: {
    enabled: false,
    token: "",
    gistId: "",
    filename: "linkbio-backup.json",
  },
};

export const DEFAULT_BACKUP_STATE: BackupState = {
  lastAttemptAt: "",
  lastSuccessAt: "",
  lastOk: false,
  lastError: "",
  lastTargets: [],
  lastSource: "",
};

export type SessionPayload = {
  sub: "admin";
  exp: number;
  iat: number;
};

/** Login rate limit defaults */
export const LOGIN_RATE_LIMIT = {
  /** Max failed attempts inside the window */
  maxFailures: 5,
  /** Window length in seconds */
  windowSeconds: 15 * 60,
} as const;
