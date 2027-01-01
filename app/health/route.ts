import { getEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const env = await getEnv();
    return Response.json({
      ok: true,
      service: "linkbio-workers",
      site: env.SITE_NAME || "LinkBio",
      version: env.APP_VERSION || "dev",
      commit: env.APP_COMMIT || null,
      deployedAt: env.APP_DEPLOYED_AT || null,
    });
  } catch {
    return Response.json({
      ok: true,
      service: "linkbio-workers",
      version: "dev",
      commit: null,
      deployedAt: null,
    });
  }
}
