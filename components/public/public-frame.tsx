import type { CSSProperties } from "react";
import { ProfileCard } from "@/components/public/profile-card";
import { LinkList } from "@/components/public/link-list";
import { SiteFooter } from "@/components/public/site-footer";
import { SiteNav } from "@/components/public/site-nav";
import { SocialRow } from "@/components/public/social-row";
import { ProjectBoard } from "@/components/public/project-board";
import { ThemeToolbar } from "@/components/public/theme-toolbar";
import { isAdminSession } from "@/lib/auth";
import { getEnv, getLinks, getProfile, getRequestPrefs, getSettings, getStore } from "@/lib/data";
import { waitUntil } from "@/lib/env";
import { featureOn } from "@/lib/features";
import { activeFontFamily, activeFontStylesheet } from "@/lib/fonts";
import { parseGithubRepo, type GithubCacheEntry } from "@/lib/github-repo";
import { createT, htmlLang } from "@/lib/i18n";
import { pickPair } from "@/lib/localized";
import { renderMarkdown } from "@/lib/markdown";
import { isLikelyBot } from "@/lib/security";
import { getTheme, resolveThemeId } from "@/lib/themes";
import { buildThemeColorOverrideCss, resolveColorSeed } from "@/lib/theme-colors";
import { cn } from "@/lib/utils";

export async function PublicFrame({ page }: { page: "home" | "projects" }) {
  const env = await getEnv();
  const store = await getStore();
  const siteName = env.SITE_NAME || "LinkBio";
  const [profile, links, settings] = await Promise.all([getProfile(), getLinks(), getSettings()]);
  const { colorMode, localePref, locale, hdrs } = await getRequestPrefs(settings);

  if (page === "home" && !isLikelyBot(hdrs)) {
    await waitUntil(store.incrementPageViews());
  }

  const themeId = resolveThemeId(settings.theme, env.DEFAULT_THEME);
  const theme = getTheme(themeId);
  const t = createT(locale);
  const isAdmin = await isAdminSession();
  const seed = resolveColorSeed(settings.themeColorMode, settings.customColor);
  const dynamicColorCss = seed ? buildThemeColorOverrideCss(seed, themeId) : null;
  const hasBg = Boolean(settings.background && /^https?:\/\//i.test(settings.background));
  const useGradient = Boolean(theme.features?.gradientBg) && !hasBg;

  const showNav = featureOn(settings, "nav");
  const showProjects = featureOn(settings, "projects");
  const socialOn = featureOn(settings, "social");
  const bilingual = featureOn(settings, "bilingual");
  const fontFamily = activeFontFamily(settings);
  const fontStylesheet = activeFontStylesheet(settings);
  const socialLinks = socialOn ? links.filter((link) => link.enabled && link.social && link.url) : [];
  const listLinks = socialOn ? links.filter((link) => !link.social) : links;
  const longMd = featureOn(settings, "longBio")
    ? pickPair(profile.bioLongZh, profile.bioLongEn, locale, bilingual)
    : "";
  const longHtml = longMd.trim() ? renderMarkdown(longMd) : "";

  let projects = null;
  const metas: Record<string, GithubCacheEntry> = {};
  if (page === "projects") {
    projects = await store.getProjects();
    const targets = projects.items.filter((item) => item.enabled && parseGithubRepo(item.github));
    await Promise.all(
      targets.map(async (item) => {
        const spec = parseGithubRepo(item.github);
        if (!spec) return;
        metas[item.id] = await store.getGithubMeta(spec);
      }),
    );
  }

  const fontStyle = fontFamily
    ? ({ "--theme-font": fontFamily } as CSSProperties)
    : undefined;

  return (
    <>
      {fontStylesheet ? <link rel="stylesheet" href={fontStylesheet} /> : null}
      {dynamicColorCss ? (
        <style id="theme-color-override" dangerouslySetInnerHTML={{ __html: dynamicColorCss }} />
      ) : null}
      {/*
        Use a real box (not display:contents) so [data-theme-id] descendant
        selectors in theme tokens.css apply reliably.
      */}
      <div
        lang={htmlLang(locale)}
        data-theme={colorMode}
        data-theme-id={themeId}
        data-avatar={profile.avatarShape === "square" ? "square" : "circle"}
        className="relative min-h-screen min-h-dvh bg-background text-foreground"
        style={fontStyle}
      >
        <ThemeToolbar
          colorMode={colorMode}
          localePref={localePref}
          labels={{
            color: t("public.toolbar.color"),
            system: t("public.toolbar.color.system"),
            light: t("public.toolbar.color.light"),
            dark: t("public.toolbar.color.dark"),
            locale: t("public.toolbar.locale"),
            auto: t("public.toolbar.locale.auto"),
            zh: t("public.toolbar.locale.zh"),
            en: t("public.toolbar.locale.en"),
          }}
        />
        <main
          className={cn("theme-page", useGradient && "theme-page--gradient")}
          style={
            hasBg
              ? {
                  backgroundImage: `linear-gradient(rgba(0,0,0,.55),rgba(0,0,0,.75)),url(${settings.background})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }
              : undefined
          }
        >
          <div className={cn("theme-stack", page === "projects" && "theme-stack--wide")}>
            {showNav ? (
              <SiteNav
                page={page}
                showProjects={showProjects}
                label={t("public.nav.label")}
                meLabel={t("public.nav.me")}
                projectsLabel={t("public.nav.projects")}
              />
            ) : null}
            {page === "home" ? (
              <div className="theme-home">
                <div className="theme-card theme-profile-card">
                  <ProfileCard profile={profile} />
                  {socialLinks.length ? <SocialRow links={socialLinks} label={t("public.social.label")} /> : null}
                  <LinkList
                    links={listLinks}
                    emptyLabel={socialLinks.length ? "" : t("public.emptyLinks")}
                  />
                </div>
                {longHtml ? (
                  <section className="theme-card theme-longbio" aria-label={t("public.longBio")}>
                    <div className="theme-prose" dangerouslySetInnerHTML={{ __html: longHtml }} />
                  </section>
                ) : null}
              </div>
            ) : (
              <ProjectBoard
                doc={projects || { categories: [], items: [] }}
                metas={metas}
                locale={locale}
                bilingual={bilingual}
                labels={{
                  empty: t("public.projects.empty"),
                  website: t("public.projects.website"),
                  github: t("public.projects.github"),
                  deprecated: t("public.projects.deprecated"),
                  stars: t("public.projects.stars"),
                  uncategorized: t("admin.projects.uncategorized"),
                }}
              />
            )}
            <SiteFooter
              settings={settings}
              siteName={siteName}
              isAdmin={isAdmin}
              defaultText={t("public.footer.site", { siteName })}
            />
          </div>
        </main>
      </div>
      <script
        dangerouslySetInnerHTML={{
          __html: `document.documentElement.setAttribute('data-theme',${JSON.stringify(colorMode)});document.documentElement.setAttribute('data-theme-id',${JSON.stringify(themeId)});document.documentElement.lang=${JSON.stringify(htmlLang(locale))};`,
        }}
      />
    </>
  );
}
