import { cn } from "@/lib/utils";

/**
 * Admin card surface — plain divs only.
 * Compound client-library cards can serialize as $undefined under RSC
 * on OpenNext/Workers and crash the admin payload.
 */
export function AdminPanel({
  title,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  if (title != null && title !== "") {
    return (
      <div
        className={cn(
          "flex w-full flex-col overflow-visible rounded-[var(--admin-radius)] bg-admin-surface text-base ring-1 ring-admin-line",
          className,
        )}
      >
        <div className="flex items-center gap-2 px-6 pt-5 pb-1 text-sm font-semibold text-admin-strong">
          {title}
        </div>
        <div
          className={cn(
            "relative flex flex-col gap-2 overflow-visible px-6 pt-2 pb-6 text-inherit",
            bodyClassName,
          )}
        >
          {children}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "overflow-visible rounded-[var(--admin-radius)] bg-admin-surface p-4 shadow-xs ring-1 ring-admin-line",
        className,
      )}
    >
      {children}
    </div>
  );
}
