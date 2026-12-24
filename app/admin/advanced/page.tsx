import { redirect } from "next/navigation";
import { saveAdvancedAction } from "../actions";
import { AdminPageHeader, AdminSection } from "@/components/admin/app-shell";
import { InfoTip } from "@/components/admin/info-tip";
import { AdminSelect } from "@/components/admin/admin-select";
import { Flash } from "@/components/admin/flash";
import { SubmitButton } from "@/components/base/submit-button";
import { Switch } from "@/components/base/switch";
import { isAdminSession } from "@/lib/auth";
import { getAdminUi } from "@/lib/admin-ui";
import { getCsrfToken } from "@/lib/csrf";
import { resolveAdminFlash } from "@/lib/flash";
import { CSRF_FIELD } from "@/lib/security";
import type { AdvancedFeatures } from "@/lib/types";
import type { TranslateFn } from "@/lib/i18n";

export const dynamic = "force-dynamic";

function FeatureRow({
  name,
  label,
  hint,
  about,
  checked,
}: {
  name: string;
  label: string;
  hint: string;
  about: string;
  checked: boolean;
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 text-sm text-admin-text">
      <span className="inline-flex min-w-0 items-center gap-1.5">
        <span>{label}</span>
        <InfoTip label={about} text={hint} />
      </span>
      <Switch name={name} value="1" defaultChecked={checked} />
    </div>
  );
}

const FEATURE_FIELDS: { name: string; key: keyof AdvancedFeatures; label: string; hint: string }[] = [
  { name: "featureNav", key: "nav", label: "admin.advanced.nav", hint: "admin.advanced.navHint" },
  { name: "featureProjects", key: "projects", label: "admin.advanced.projects", hint: "admin.advanced.projectsHint" },
  { name: "featureLongBio", key: "longBio", label: "admin.advanced.longBio", hint: "admin.advanced.longBioHint" },
  { name: "featureSocial", key: "social", label: "admin.advanced.social", hint: "admin.advanced.socialHint" },
  { name: "featureBilingual", key: "bilingual", label: "admin.advanced.bilingual", hint: "admin.advanced.bilingualHint" },
  { name: "featureFont", key: "font", label: "admin.advanced.font", hint: "admin.advanced.fontHint" },
];

export default async function AdvancedPage({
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
      <AdminPageHeader title={t("admin.page.advanced")} description={t("admin.advanced.subtitle")} />
      <Flash message={flash} />
      <form action={saveAdvancedAction} className="space-y-6">
        <input type="hidden" name={CSRF_FIELD} value={csrf} />
        <AdminSection>
          <FeatureRow
            name="advancedMode"
            label={t("admin.advanced.mode")}
            hint={t("admin.advanced.modeHint")}
            about={t("admin.advanced.about")}
            checked={settings.advancedMode}
          />
        </AdminSection>
        {settings.advancedMode ? (
          <AdminSection
            title={t("admin.advanced.features")}
            description={t("admin.advanced.featuresHint")}
          >
            <input type="hidden" name="featuresPresent" value="1" />
            <div className="space-y-1">
              {FEATURE_FIELDS.map((field) => (
                <FeatureRow
                  key={field.key}
                  name={field.name}
                  label={t(field.label)}
                  hint={t(field.hint)}
                  about={t("admin.advanced.about")}
                  checked={settings.features[field.key]}
                />
              ))}
            </div>
            {settings.features.font ? (
              <div className="mt-4 max-w-sm">
                <input type="hidden" name="fontPresent" value="1" />
                <FontSelect t={t} value={settings.font} />
              </div>
            ) : null}
          </AdminSection>
        ) : null}
        <SubmitButton type="submit" variant="primary" pendingLabel={t("admin.common.saving")}>
          {t("admin.advanced.save")}
        </SubmitButton>
      </form>
    </>
  );
}

function FontSelect({ t, value }: { t: TranslateFn; value: string }) {
  return (
    <AdminSelect
      id="font"
      name="font"
      label={t("admin.advanced.fontChoice")}
      defaultValue={value}
      options={[
        { value: "system", label: t("admin.advanced.font.system") },
        { value: "maple", label: t("admin.advanced.font.maple") },
        { value: "sans", label: t("admin.advanced.font.sans") },
        { value: "serif", label: t("admin.advanced.font.serif") },
      ]}
    />
  );
}
