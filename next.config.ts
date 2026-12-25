import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // OpenNext Cloudflare does not support edge runtime export
  poweredByHeader: false,
};

export default nextConfig;

// Local `next dev` only. Workers AI has no local simulator, so an unconditional
// init opens a remote proxy and `next build` fails without CLOUDFLARE_API_TOKEN.
// remoteBindings: false keeps KV on this machine and leaves AI unset until deploy.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
if (process.env.NODE_ENV === "development") {
  void initOpenNextCloudflareForDev({ remoteBindings: false });
}
