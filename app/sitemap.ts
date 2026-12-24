import type { MetadataRoute } from "next";
import { getEnv, getSettings } from "@/lib/data";
import { featureOn } from "@/lib/features";
import { publishableSiteOrigin } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  try {
    const env = await getEnv();
    const origin = publishableSiteOrigin(env.SITE_URL);
    if (!origin) return [];
    const urls: MetadataRoute.Sitemap = [{ url: `${origin}/` }];
    const settings = await getSettings();
    if (featureOn(settings, "projects")) urls.push({ url: `${origin}/projects` });
    return urls;
  } catch {
    return [];
  }
}
