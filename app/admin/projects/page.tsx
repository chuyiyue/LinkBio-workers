import Link from "next/link";
import { redirect } from "next/navigation";
import { LinkButton } from "@/components/base/button";
import { Badge } from "@/components/base/badge";
import {
  deleteCategoryAction,
  deleteProjectAction,
  reorderCategoryAction,
  reorderProjectAction,
  toggleProjectAction,
} from "../actions";
import { AdminPageHeader } from "@/components/admin/app-shell";
import { Flash } from "@/components/admin/flash";
import { InfoTip } from "@/components/admin/info-tip";
import { OrderedRowActions } from "@/components/admin/ordered-row-actions";
import { isAdminSession } from "@/lib/auth";
import { getAdminUi } from "@/lib/admin-ui";
import { getCsrfToken } from "@/lib/csrf";
import { featureOn } from "@/lib/features";
import { resolveAdminFlash } from "@/lib/flash";

export const dynamic = "force-dynamic";

export default async function ProjectsAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  if (!(await isAdminSession())) redirect("/admin/login");
  const { store, settings, t } = await getAdminUi();
  const doc = await store.getProjects();
  const csrf = await getCsrfToken();
  const flash = await resolveAdminFlash((await searchParams).msg);
  const categories = [...doc.categories].sort((a, b) => a.order - b.order);
  const visible = featureOn(settings, "projects");

  const projectLabels = {
    more: t("admin.projects.more"),
    edit: t("admin.projects.edit"),
    enable: t("admin.links.enable"),
    disable: t("admin.links.disable"),
    moveUp: t("admin.links.moveUp"),
    moveDown: t("admin.links.moveDown"),
    delete: t("admin.projects.delete"),
    deleteConfirm: t("admin.projects.deleteConfirm"),
    confirm: t("admin.common.confirm"),
    cancel: t("admin.common.cancel"),
  };
  const categoryLabels = {
    ...projectLabels,
    deleteConfirm: t("admin.projects.categoryDeleteConfirm"),
  };

  return (
    <>
      <AdminPageHeader
        title={t("admin.page.projects")}
        description={t("admin.projects.subtitle")}
        actions={
          <>
            <LinkButton href="/admin/projects/categories/new" variant="outline" size="sm">
              {t("admin.projects.addCategory")}
            </LinkButton>
            <LinkButton href="/admin/projects/new" variant="primary" size="sm">
              {t("admin.projects.add")}
            </LinkButton>
          </>
        }
      />
      <Flash message={flash} />
      {!visible ? (
        <p className="mb-4 flex items-center gap-1.5 text-sm text-admin-muted">
          <span className="inline-block size-2 rounded-full bg-admin-muted" aria-hidden />
          {t("admin.projects.hiddenHint")}
          <InfoTip label={t("admin.advanced.about")} text={t("admin.advanced.projectsHint")} />
        </p>
      ) : null}
      {categories.length === 0 && doc.items.length === 0 ? (
        <section className="admin-list">
          <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
            <p className="text-sm text-admin-muted">{t("admin.projects.empty")}</p>
            <LinkButton href="/admin/projects/categories/new" variant="primary" size="sm">
              {t("admin.projects.addCategory")}
            </LinkButton>
          </div>
        </section>
      ) : (
        <div className="space-y-6">
          {categories.map((cat, index) => {
            const items = doc.items
              .filter((item) => item.categoryId === cat.id)
              .sort((a, b) => a.order - b.order);
            return (
              <section key={cat.id} className="space-y-2">
                <div className="flex items-center gap-2">
                  <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-admin-strong">
                    {cat.name || t("admin.stats.empty")}
                  </h2>
                  <Badge variant="neutral">{items.length}</Badge>
                  <OrderedRowActions
                    id={cat.id}
                    isFirst={index === 0}
                    isLast={index === categories.length - 1}
                    csrf={csrf}
                    editHref={`/admin/projects/categories/${cat.id}`}
                    reorderAction={reorderCategoryAction}
                    deleteAction={deleteCategoryAction}
                    labels={categoryLabels}
                  />
                </div>
                {items.length ? (
                  <section className="admin-list">
                    {items.map((item, itemIndex) => (
                      <div key={item.id} className="admin-list-row">
                        <Link href={`/admin/projects/${item.id}`} className="min-w-0 flex-1">
                          <p className="truncate font-medium text-admin-strong">
                            {item.name || t("admin.stats.empty")}
                          </p>
                          <p className="truncate text-sm text-admin-muted">{item.summaryZh || item.summaryEn || item.website || item.github}</p>
                        </Link>
                        <Badge variant={item.enabled ? "success" : "neutral"}>
                          {item.enabled ? t("admin.projects.badgeOn") : t("admin.projects.badgeOff")}
                        </Badge>
                        <OrderedRowActions
                          id={item.id}
                          enabled={item.enabled}
                          isFirst={itemIndex === 0}
                          isLast={itemIndex === items.length - 1}
                          csrf={csrf}
                          editHref={`/admin/projects/${item.id}`}
                          toggleAction={toggleProjectAction}
                          reorderAction={reorderProjectAction}
                          deleteAction={deleteProjectAction}
                          labels={projectLabels}
                        />
                      </div>
                    ))}
                  </section>
                ) : null}
              </section>
            );
          })}
          {(() => {
            const loose = doc.items
              .filter((item) => !categories.some((cat) => cat.id === item.categoryId))
              .sort((a, b) => a.order - b.order);
            if (!loose.length) return null;
            return (
              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-admin-strong">{t("admin.projects.uncategorized")}</h2>
                <section className="admin-list">
                  {loose.map((item, itemIndex) => (
                    <div key={item.id} className="admin-list-row">
                      <Link href={`/admin/projects/${item.id}`} className="min-w-0 flex-1">
                        <p className="truncate font-medium text-admin-strong">{item.name || t("admin.stats.empty")}</p>
                        <p className="truncate text-sm text-admin-muted">{item.summaryZh || item.summaryEn || item.website || item.github}</p>
                      </Link>
                      <Badge variant={item.enabled ? "success" : "neutral"}>
                        {item.enabled ? t("admin.projects.badgeOn") : t("admin.projects.badgeOff")}
                      </Badge>
                      <OrderedRowActions
                        id={item.id}
                        enabled={item.enabled}
                        isFirst={itemIndex === 0}
                        isLast={itemIndex === loose.length - 1}
                        csrf={csrf}
                        editHref={`/admin/projects/${item.id}`}
                        toggleAction={toggleProjectAction}
                        reorderAction={reorderProjectAction}
                        deleteAction={deleteProjectAction}
                        labels={projectLabels}
                      />
                    </div>
                  ))}
                </section>
              </section>
            );
          })()}
        </div>
      )}
    </>
  );
}
