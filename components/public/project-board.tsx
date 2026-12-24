import { Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { GithubCacheEntry } from "@/lib/github-repo";
import type { Locale, ProjectsDoc } from "@/lib/types";
import { pickLocalized } from "@/lib/localized";

export function ProjectBoard({
  doc,
  metas,
  locale,
  bilingual,
  labels,
}: {
  doc: ProjectsDoc;
  metas: Record<string, GithubCacheEntry | undefined>;
  locale: Locale;
  bilingual: boolean;
  labels: {
    empty: string;
    website: string;
    github: string;
    deprecated: string;
    stars: string;
    uncategorized: string;
  };
}) {
  const enabled = doc.items.filter((item) => item.enabled).sort((a, b) => a.order - b.order);
  if (!enabled.length) {
    return <p className="text-sm text-muted-foreground">{labels.empty}</p>;
  }

  const categories = [...doc.categories].sort((a, b) => a.order - b.order);
  const groups = categories
    .map((cat) => ({
      id: cat.id,
      name: pickLocalized(cat.name, cat.nameZh, cat.nameEn, locale, bilingual) || cat.name,
      items: enabled.filter((item) => item.categoryId === cat.id),
    }))
    .filter((group) => group.items.length > 0);
  const loose = enabled.filter((item) => !item.categoryId || !categories.some((cat) => cat.id === item.categoryId));
  if (loose.length) {
    groups.push({ id: "uncategorized", name: labels.uncategorized, items: loose });
  }

  return (
    <div className="theme-projects">
      {groups.map((group) => (
        <section key={group.id} className="theme-project-group">
          <h2 className="theme-project-heading">{group.name}</h2>
          <div className="theme-project-grid">
            {group.items.map((item) => {
              const name = pickLocalized(item.name, item.nameZh, item.nameEn, locale, bilingual) || item.name;
              const summary = pickLocalized(item.summary, item.summaryZh, item.summaryEn, locale, bilingual);
              const meta = metas[item.id];
              const stars = meta && typeof meta.stars === "number" ? meta.stars : null;
              return (
                <article key={item.id} className="theme-project-card">
                  <div className="flex min-w-0 items-start gap-3">
                    {item.logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.logo} alt="" className="theme-project-logo" />
                    ) : (
                      <span className="theme-project-logo theme-project-logo-fallback" aria-hidden>
                        {(name || "?").trim().charAt(0).toUpperCase() || "?"}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold leading-snug">{name}</h3>
                        {meta?.archived ? <Badge variant="muted">{labels.deprecated}</Badge> : null}
                      </div>
                      {summary ? <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{summary}</p> : null}
                    </div>
                  </div>
                  <div className="theme-project-links">
                    {item.website ? (
                      <a href={item.website} target="_blank" rel="noopener noreferrer">
                        {labels.website}
                      </a>
                    ) : null}
                    {item.github ? (
                      <a href={item.github} target="_blank" rel="noopener noreferrer">
                        {labels.github}
                      </a>
                    ) : null}
                    {stars !== null ? (
                      <span className="theme-project-stars" title={labels.stars.replace("{count}", String(stars))}>
                        <Star className="size-3.5" aria-hidden />
                        <span>{stars}</span>
                      </span>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
