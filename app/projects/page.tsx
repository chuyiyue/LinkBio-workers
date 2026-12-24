import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicFrame } from "@/components/public/public-frame";
import { getEnv, getRequestPrefs, getSettings } from "@/lib/data";
import { featureOn } from "@/lib/features";
import { createT } from "@/lib/i18n";
import { publicPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  if (!featureOn(settings, "projects")) return {};
  const env = await getEnv();
  const siteName = env.SITE_NAME || "LinkBio";
  const { locale } = await getRequestPrefs(settings);
  const title = createT(locale)("public.nav.projects");
  return publicPageMetadata({
    title: `${title}-${siteName}`,
    description: createT(locale)("public.metaDescription", { siteName }),
    siteName,
    siteUrl: env.SITE_URL,
    avatar: "",
  });
}

/**
 * Reachable only when advanced mode and the projects switch are on.
 * Otherwise this is a 404. The home page is unchanged.
 */
export default async function ProjectsPage() {
  const settings = await getSettings();
  if (!featureOn(settings, "projects")) notFound();
  return <PublicFrame page="projects" />;
}
