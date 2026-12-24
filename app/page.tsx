import type { Metadata } from "next";
import { PublicFrame } from "@/components/public/public-frame";
import { getEnv, getProfile, getRequestPrefs, getSettings } from "@/lib/data";
import { publicPageMetadata } from "@/lib/seo";
import { createT } from "@/lib/i18n";

export const dynamic = "force-dynamic";

function truncateName(name: string, max = 40): string {
  const t = name.trim();
  if (t.length <= max) return t;
  return t.slice(0, max);
}

export async function generateMetadata(): Promise<Metadata> {
  try {
    const env = await getEnv();
    const profile = await getProfile();
    const settings = await getSettings();
    const siteName = env.SITE_NAME || "LinkBio";
    const name = truncateName(profile.name || "");
    // absolute avoids root layout default/template overriding page title
    const displayTitle = name ? `${name}-LinkBio` : siteName;
    const { locale } = await getRequestPrefs(settings);
    const description = createT(locale)("public.metaDescription", { siteName });
    return publicPageMetadata({
      title: displayTitle,
      description,
      siteName,
      siteUrl: env.SITE_URL,
      avatar: profile.avatar || "",
    });
  } catch {
    return {
      title: { absolute: "LinkBio" },
      icons: {
        icon: [{ url: "/icon", type: "image/svg+xml" }],
      },
    };
  }
}

export default async function PublicPage() {
  return <PublicFrame page="home" />;
}
