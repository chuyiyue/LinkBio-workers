"use client";

import type { LinkItem } from "@/lib/types";
import { resolveLinkIconSrc } from "@/lib/icons";

function sendClick(id: string) {
  try {
    navigator.sendBeacon(
      "/api/click",
      new Blob([JSON.stringify({ id })], { type: "application/json" }),
    );
  } catch {
    void fetch("/api/click", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
      keepalive: true,
    });
  }
}

export function SocialRow({ links, label }: { links: LinkItem[]; label: string }) {
  if (!links.length) return null;
  return (
    <nav className="theme-social" aria-label={label}>
      {links.map((link) => {
        const src = resolveLinkIconSrc(link.icon);
        const remote = /^https?:\/\//i.test((link.icon || "").trim());
        return (
          <a
            key={link.id}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={link.title || link.url}
            title={link.title || link.url}
            data-link-id={link.id}
            onClick={() => sendClick(link.id)}
            className="theme-social-link"
          >
            {remote ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt="" width={20} height={20} className="h-5 w-5 object-contain" />
            ) : (
              <span
                aria-hidden
                className="inline-block h-5 w-5 bg-current"
                style={{
                  maskImage: `url(${src})`,
                  WebkitMaskImage: `url(${src})`,
                  maskSize: "contain",
                  WebkitMaskSize: "contain",
                  maskRepeat: "no-repeat",
                  WebkitMaskRepeat: "no-repeat",
                  maskPosition: "center",
                  WebkitMaskPosition: "center",
                }}
              />
            )}
          </a>
        );
      })}
    </nav>
  );
}
