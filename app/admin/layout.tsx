import { AdminAppShell, type AdminShellLabels } from "@/components/admin/app-shell";
import { getAdminUi } from "@/lib/admin-ui";
import { getCsrfToken } from "@/lib/csrf";

function modeFromPref(pref: string | null | undefined): "light" | "dark" | "system" {
  if (pref === "light" || pref === "dark") return pref;
  return "system";
}

export default async function AdminRootLayout({ children }: { children: React.ReactNode }) {
  let colorMode: "system" | "light" | "dark" = "system";
  let siteName = "LinkBio";
  let csrf = "";
  let labels: AdminShellLabels = {
    overview: "Overview",
    profile: "Profile",
    links: "Links",
    theme: "Theme",
    projects: "Projects",
    advanced: "Advanced",
    data: "Data",
    publicSite: "Public site",
    logout: "Logout",
    menu: "Menu",
    close: "Close",
    appearance: "Appearance",
    day: "Day",
    night: "Night",
    auto: "Auto",
    groupContent: "Content",
    groupSite: "Site",
    navNew: "New",
    navEdit: "Edit",
  };
  let counts: { links?: number; projects?: number } | undefined;

  try {
    const ui = await getAdminUi();
    colorMode = ui.colorMode;
    siteName = ui.siteName;
    csrf = await getCsrfToken();
    labels = {
      overview: ui.t("admin.nav.overview"),
      profile: ui.t("admin.nav.profile"),
      links: ui.t("admin.nav.links"),
      theme: ui.t("admin.nav.theme"),
      projects: ui.t("admin.nav.projects"),
      advanced: ui.t("admin.nav.advanced"),
      data: ui.t("admin.nav.data"),
      publicSite: ui.t("admin.nav.public"),
      logout: ui.t("admin.nav.logout"),
      menu: ui.t("admin.nav.menu"),
      close: ui.t("admin.nav.close"),
      appearance: ui.t("admin.nav.appearance"),
      day: ui.t("admin.nav.day"),
      night: ui.t("admin.nav.night"),
      auto: ui.t("admin.nav.auto"),
      groupContent: ui.t("admin.nav.groupContent"),
      groupSite: ui.t("admin.nav.groupSite"),
      navNew: ui.t("admin.nav.new"),
      navEdit: ui.t("admin.nav.edit"),
    };
    try {
      const [links, projects] = await Promise.all([ui.store.getLinks(), ui.store.getProjects()]);
      counts = { links: links.length, projects: projects.items?.length ?? 0 };
    } catch { /* counts are decorative */ }
  } catch {
    /* bindings unavailable during some tool paths */
  }

  const mode = modeFromPref(colorMode);

  return (
    <div className="admin-root" data-mode={mode === "system" ? undefined : mode} data-admin-root>
      {mode === "system" ? (
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var r=document.querySelector('[data-admin-root]');if(!r)return;var d=window.matchMedia('(prefers-color-scheme: dark)').matches;r.setAttribute('data-mode',d?'dark':'light');}catch(e){}})();`,
          }}
        />
      ) : null}
      <AdminAppShell
        siteName={siteName}
        csrf={csrf}
        colorMode={colorMode}
        labels={labels}
        counts={counts}
      >
        {children}
      </AdminAppShell>
    </div>
  );
}
