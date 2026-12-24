import Link from "next/link";
import { redirect } from "next/navigation";
import { saveCategoryAction } from "../../../actions";
import { AdminPageHeader, AdminSection } from "@/components/admin/app-shell";
import { CategoryFields } from "@/components/admin/project-form";
import { Flash } from "@/components/admin/flash";
import { isAdminSession } from "@/lib/auth";
import { getAdminUi } from "@/lib/admin-ui";
import { getCsrfToken } from "@/lib/csrf";
import { featureOn } from "@/lib/features";
import { resolveAdminFlash } from "@/lib/flash";

export const dynamic = "force-dynamic";

export default async function NewCategoryPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  if (!(await isAdminSession())) redirect("/admin/login");
  const { settings, t } = await getAdminUi();
  const csrf = await getCsrfToken();
  const flash = await resolveAdminFlash((await searchParams).msg);

  return (
    <>
      <Link href="/admin/projects" className="mb-4 inline-flex text-sm font-medium text-admin-muted hover:text-admin-text">
        {t("admin.projects.back")}
      </Link>
      <AdminPageHeader title={t("admin.page.categoryNew")} />
      <Flash message={flash} />
      <AdminSection>
        <form action={saveCategoryAction}>
          <CategoryFields
            csrf={csrf}
            t={t}
            bilingual={featureOn(settings, "bilingual")}
            submitLabel={t("admin.projects.addCategory")}
          />
        </form>
      </AdminSection>
    </>
  );
}
