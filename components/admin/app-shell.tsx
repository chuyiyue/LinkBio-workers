"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Database,
  ExternalLink,
  FolderKanban,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Palette,
  SlidersHorizontal,
  Sun,
  User,
  X,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { logoutAction } from "@/app/admin/actions";
import { CSRF_FIELD } from "@/lib/security";
import { COLOR_COOKIE, COLOR_STORAGE_KEY } from "@/lib/prefs";
import type { ColorMode } from "@/lib/types";
import { cn } from "@/lib/utils";

export type AdminShellLabels = {
  overview: string;
  profile: string;
  links: string;
  theme: string;
  projects: string;
  advanced: string;
  data: string;
  publicSite: string;
  logout: string;
  menu: string;
  close: string;
  appearance: string;
  day: string;
  night: string;
  auto: string;
  groupContent: string;
  groupSite: string;
  navNew: string;
  navEdit: string;
};

export type AdminShellCounts = { links?: number; projects?: number };

const YEAR = 31536000;

const NAV = [
  { href: "/admin", key: "overview" as const, icon: LayoutDashboard, match: (p: string) => p === "/admin" },
  { href: "/admin/profile", key: "profile" as const, icon: User, match: (p: string) => p.startsWith("/admin/profile") },
  { href: "/admin/links", key: "links" as const, icon: Link2, match: (p: string) => p.startsWith("/admin/links") },
  { href: "/admin/projects", key: "projects" as const, icon: FolderKanban, match: (p: string) => p.startsWith("/admin/projects") },
  { href: "/admin/theme", key: "theme" as const, icon: Palette, match: (p: string) => p.startsWith("/admin/theme") },
  { href: "/admin/advanced", key: "advanced" as const, icon: SlidersHorizontal, match: (p: string) => p.startsWith("/admin/advanced") },
  { href: "/admin/data", key: "data" as const, icon: Database, match: (p: string) => p.startsWith("/admin/data") },
];

const NAV_GROUPS = [
  { key: "content", labelKey: "groupContent" as const, items: ["profile", "links", "projects"] },
  { key: "site", labelKey: "groupSite" as const, items: ["theme", "advanced", "data"] },
] as const;

const GROUP_STORAGE_KEY = "linkbio-admin-nav-groups";

function setCookie(name: string, value: string) {
  const secure = typeof location !== "undefined" && location.protocol === "https:";
  let s = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${YEAR}; SameSite=Lax`;
  if (secure) s += "; Secure";
  document.cookie = s;
}

const COLOR_SEGMENTS = [
  { value: "light", icon: Sun, labelKey: "day" },
  { value: "dark", icon: Moon, labelKey: "night" },
  { value: "system", icon: Monitor, labelKey: "auto" },
] as const;

function applyColor(mode: ColorMode) {
  document.documentElement.setAttribute("data-theme", mode);
  document.documentElement.classList.toggle("dark", mode === "dark");
  document.documentElement.classList.toggle("light", mode === "light");
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.setAttribute("content", mode === "system" ? "light dark" : mode);

  const root = document.querySelector<HTMLElement>("[data-admin-root]");
  if (root) {
    if (mode === "system") {
      const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      root.setAttribute("data-mode", dark ? "dark" : "light");
    } else {
      root.setAttribute("data-mode", mode);
    }
  }

  try {
    localStorage.setItem(COLOR_STORAGE_KEY, mode);
  } catch {
    /* ignore */
  }
  setCookie(COLOR_COOKIE, mode);
}

export function AdminAppShell({
  children,
  siteName,
  csrf,
  colorMode,
  labels,
  counts,
}: {
  children: React.ReactNode;
  siteName: string;
  csrf: string;
  colorMode: ColorMode;
  labels: AdminShellLabels;
  counts?: AdminShellCounts;
}) {
  const pathname = usePathname() || "/admin";
  const isLogin = pathname.startsWith("/admin/login");
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  useEffect(() => {
    try {
      const raw = localStorage.getItem(GROUP_STORAGE_KEY);
      if (raw) setCollapsed(JSON.parse(raw) as Record<string, boolean>);
    } catch { /* ignore */ }
  }, []);
  function toggleGroup(key: string) {
    setCollapsed((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try { localStorage.setItem(GROUP_STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }
  const [mode, setMode] = useState<ColorMode>(colorMode);
  const logoutRef = useRef<HTMLFormElement>(null);
  const router = useRouter();

  useEffect(() => {
    setMode(colorMode);
  }, [colorMode]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (isLogin) {
    return <div className="admin-login-frame">{children}</div>;
  }

  function chooseColor(next: ColorMode) {
    setMode(next);
    applyColor(next);
    router.refresh();
  }

  return (
    <div className="admin-app">
      {open ? (
        <button
          type="button"
          className="admin-sidebar-backdrop"
          aria-label={labels.close}
          onClick={() => setOpen(false)}
        />
      ) : null}

      <aside className={cn("admin-sidebar", open && "is-open")} aria-label={siteName}>
        <div className="admin-sidebar-brand">
          <Link href="/admin" className="admin-sidebar-logo" onClick={() => setOpen(false)}>
            <span className="truncate">{siteName}</span>
          </Link>
          <button
            type="button"
            className="admin-icon-btn md:hidden"
            aria-label={labels.close}
            onClick={() => setOpen(false)}
          >
            <X className="size-4" />
          </button>
        </div>

        <nav className="admin-sidebar-nav">
          {(() => {
            const renderItem = (item: (typeof NAV)[number], sub: boolean) => {
              const Icon = item.icon;
              const active = item.match(pathname);
              const count = item.key === "links" ? counts?.links : item.key === "projects" ? counts?.projects : undefined;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn("admin-sidebar-link", sub && "is-sub", active && "is-active")}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setOpen(false)}
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="admin-sidebar-link-label">{labels[item.key]}</span>
                  {typeof count === "number" ? <span className="admin-count-badge">{count}</span> : null}
                </Link>
              );
            };
            const overview = NAV[0];
            return (
              <>
                {renderItem(overview, false)}
                {NAV_GROUPS.map((group) => {
                  const items = NAV.filter((i) => (group.items as readonly string[]).includes(i.key));
                  const hasActive = items.some((i) => i.match(pathname));
                  const isCollapsed = !!collapsed[group.key] && !hasActive;
                  return (
                    <div key={group.key} className="admin-nav-group">
                      <button
                        type="button"
                        className="admin-nav-group-head"
                        aria-expanded={!isCollapsed}
                        onClick={() => toggleGroup(group.key)}
                      >
                        <span>{labels[group.labelKey]}</span>
                        <ChevronDown className={cn("size-3.5 shrink-0 transition-transform", isCollapsed && "-rotate-90")} />
                      </button>
                      {!isCollapsed ? <div className="admin-nav-group-items">{items.map((i) => renderItem(i, true))}</div> : null}
                    </div>
                  );
                })}
              </>
            );
          })()}
        </nav>

        <div className="admin-sidebar-foot">
          <Link href="/" target="_blank" rel="noopener noreferrer" className="admin-sidebar-link" data-sidebar-row="public">
            <ExternalLink className="size-4 shrink-0" />
            <span className="truncate">{labels.publicSite}</span>
          </Link>

          <div className="admin-sidebar-link admin-sidebar-appearance" data-sidebar-row="appearance">
            <Palette className="size-4 shrink-0" aria-hidden />
            <span className="admin-appearance-label">{labels.appearance}</span>
            <span className="admin-appearance-split" aria-hidden />
            <div className="admin-seg" role="group" aria-label={labels.appearance}>
              {COLOR_SEGMENTS.map((segment) => {
                const Icon = segment.icon;
                const on = mode === segment.value;
                const label = labels[segment.labelKey];
                return (
                  <button
                    key={segment.value}
                    type="button"
                    className={cn(on && "is-on")}
                    aria-label={label}
                    aria-pressed={on}
                    title={label}
                    onClick={() => chooseColor(segment.value)}
                  >
                    <Icon className="size-3.5" />
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            className="admin-sidebar-link text-admin-danger"
            data-sidebar-row="logout"
            onClick={() => logoutRef.current?.requestSubmit()}
          >
            <LogOut className="size-4 shrink-0" />
            <span className="truncate">{labels.logout}</span>
          </button>

          <form ref={logoutRef} action={logoutAction} className="hidden">
            <input type="hidden" name={CSRF_FIELD} value={csrf} />
          </form>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-mobile-bar">
          <button
            type="button"
            className="admin-icon-btn"
            aria-label={labels.menu}
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Menu className="size-4" />
          </button>
          <span className="truncate text-sm font-semibold text-admin-strong">{siteName}</span>
          <span className="w-9" />
        </header>
        <div className="admin-main-inner">
          {(() => {
            const parts = pathname.split("/").filter(Boolean);
            if (parts.length < 3) return null;
            const parent = NAV.find((i) => i.href === `/${parts[0]}/${parts[1]}`);
            if (!parent) return null;
            const ParentIcon = parent.icon;
            const current = parts[2] === "new" ? labels.navNew : labels.navEdit;
            return (
              <nav className="admin-breadcrumb" aria-label="breadcrumb">
                <ParentIcon className="size-3.5 shrink-0" />
                <Link href={parent.href} className="admin-breadcrumb-parent">{labels[parent.key]}</Link>
                <ChevronRight className="size-3.5 shrink-0" aria-hidden />
                <span className="admin-breadcrumb-current" aria-current="page">{current}</span>
              </nav>
            );
          })()}
          {children}
        </div>
      </div>
    </div>
  );
}

export function AdminPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="admin-page-header">
      <div className="min-w-0">
        <h1 className="text-[1.65rem] font-semibold tracking-tight text-admin-strong">{title}</h1>
        {description ? <p className="mt-1 text-sm text-admin-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function AdminSection({
  title,
  description,
  icon,
  count,
  children,
  className,
}: {
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  count?: number;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("admin-section", className)}>
      {title ? (
        <div className="admin-section-head">
          {icon ? <span className="admin-section-icon" aria-hidden>{icon}</span> : null}
          <h2 className="text-sm font-semibold text-admin-strong">{title}</h2>
          {typeof count === "number" ? <span className="admin-count-badge">{count}</span> : null}
          {description ? <p className="text-xs text-admin-muted">{description}</p> : null}
        </div>
      ) : null}
      <div className="admin-section-body">{children}</div>
    </section>
  );
}
