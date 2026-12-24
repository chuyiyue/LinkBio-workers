import Link from "next/link";
import { cn } from "@/lib/utils";

/** One nav for desktop and mobile. Projects is omitted when that page is off. */
export function SiteNav({
  page,
  showProjects,
  label,
  meLabel,
  projectsLabel,
}: {
  page: "home" | "projects";
  showProjects: boolean;
  label: string;
  meLabel: string;
  projectsLabel: string;
}) {
  const itemClass = (active: boolean) =>
    cn(
      "theme-topnav-link",
      active && "is-active",
    );

  return (
    <nav className="theme-topnav" aria-label={label}>
      <Link href="/" className={itemClass(page === "home")} aria-current={page === "home" ? "page" : undefined}>
        {meLabel}
      </Link>
      {showProjects ? (
        <Link
          href="/projects"
          className={itemClass(page === "projects")}
          aria-current={page === "projects" ? "page" : undefined}
        >
          {projectsLabel}
        </Link>
      ) : null}
    </nav>
  );
}
