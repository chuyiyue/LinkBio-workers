import Link from "next/link";
import { notFound, redirect } from "next/navigation";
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

export default async function EditProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ msg?: string }>;
}) {
  if (!(await isAdminSession())) redirect("/admin/login");
  const { id } = await params;
  const { store, settings, t } = await getAdminUi();
  const doc = await store.getProjects();
  const item = doc.items.find((project) => project.id === id);
  if (!item) notFound();
  const csrf = await getCsrfToken();
  const flash = await resolveAdminFlash((await searchParams).msg);

  return (
    <>
      <Link href="/admin/projects" className="mb-4 inline-flex text-sm font-medium text-admin-muted hover:text-admin-text">
        {t("admin.projects.back")}
      </Link>
      <AdminPageHeader title={t("admin.page.projectsEdit")} description={item.name} />
      <Flash message={flash} />
      <AdminSection>
        <form action={saveProjectAction}>
          <ProjectFields
            csrf={csrf}
            t={t}
            item={item}
            categories={doc.categories}
            bilingual={featureOn(settings, "bilingual")}
            submitLabel={t("admin.projects.save")}
          />
        </form>
      </AdminSection>
    </>
  );
}
