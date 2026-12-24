import Link from "next/link";
import { redirect } from "next/navigation";
import { saveProjectAction } from "../../actions";
import { AdminPageHeader, AdminSection } from "@/components/admin/app-shell";
import { Flash } from "@/components/admin/flash";
import { ProjectFields } from "@/components/admin/project-form";
import { isAdminSession } from "@/lib/auth";
import { getAdminUi } from "@/lib/admin-ui";
import { getCsrfToken } from "@/lib/csrf";
import { featureOn } from "@/lib/features";
import { resolveAdminFlash } from "@/lib/flash";

export const dynamic = "force-dynamic";

export default async function NewProjectPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  if (!(await isAdminSession())) redirect("/admin/login");
  const { store, settings, t } = await getAdminUi();
  const doc = await store.getProjects();
  const csrf = await getCsrfToken();
  const flash = await resolveAdminFlash((await searchParams).msg);

  return (
    <>
      <Link href="/admin/projects" className="mb-4 inline-flex text-sm font-medium text-admin-muted hover:text-admin-text">
        {t("admin.projects.back")}
      </Link>
      <AdminPageHeader title={t("admin.page.projectsNew")} />
      <Flash message={flash} />
      <AdminSection>
        {doc.categories.length === 0 ? (
          <p className="text-sm text-admin-muted">
            {t("admin.projects.needCategory")}{" "}
            <Link href="/admin/projects/categories/new" className="text-admin-link underline-offset-2 hover:underline">
              {t("admin.projects.addCategory")}
            </Link>
          </p>
        ) : (
          <form action={saveProjectAction}>
            <ProjectFields
              csrf={csrf}
              t={t}
              categories={doc.categories}
              bilingual={featureOn(settings, "bilingual")}
              submitLabel={t("admin.projects.add")}
            />
          </form>
        )}
      </AdminSection>
    </>
  );
}
