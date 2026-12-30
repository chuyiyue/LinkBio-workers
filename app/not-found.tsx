import Link from "next/link";
import { getRequestPrefs, getSettings } from "@/lib/data";
import { createT } from "@/lib/i18n";

export default async function NotFound() {
  let title = "找不到这个页面";
  let body = "这个地址不在站点上";
  let home = "返回首页";
  try {
    const settings = await getSettings();
    const { locale } = await getRequestPrefs(settings);
    const t = createT(locale);
    title = t("public.notFound.title");
    body = t("public.notFound.body");
    home = t("public.notFound.home");
  } catch {
    /* KV is unavailable — keep the Chinese fallback */
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="text-sm opacity-70">{body}</p>
      <Link href="/" className="text-sm underline">
        {home}
      </Link>
    </main>
  );
}
