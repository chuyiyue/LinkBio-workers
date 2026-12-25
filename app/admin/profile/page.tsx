import { redirect } from "next/navigation";
import { InfoTip } from "@/components/admin/info-tip";
import { Input, InputArea } from "@/components/base/field";
import { SubmitButton } from "@/components/base/submit-button";
import { featureOn } from "@/lib/features";
import { saveProfileAction } from "../actions";
import { AdminPageHeader, AdminSection } from "@/components/admin/app-shell";
import { Flash } from "@/components/admin/flash";
import { isAdminSession } from "@/lib/auth";
import { getAdminUi } from "@/lib/admin-ui";
import { getCsrfToken } from "@/lib/csrf";
import { resolveAdminFlash } from "@/lib/flash";
import { CSRF_FIELD } from "@/lib/security";

export const dynamic = "force-dynamic";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  if (!(await isAdminSession())) redirect("/admin/login");
  const { store, settings, t } = await getAdminUi();
  const longBio = featureOn(settings, "longBio");
  const profile = await store.getProfile();
  const csrf = await getCsrfToken();
  const sp = await searchParams;
  const flash = await resolveAdminFlash(sp.msg);

  return (
    <>
      <AdminPageHeader title={t("admin.page.profile")} description={t("admin.profile.subtitle")} />
      <Flash message={flash} />
      <AdminSection>
        <form action={saveProfileAction} className="space-y-4">
          <input type="hidden" name={CSRF_FIELD} value={csrf} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="name"
              name="name"
              label={t("admin.profile.name")}
              defaultValue={profile.name}
              required
              maxLength={80}
            />
            <Input
              id="username"
              name="username"
              label={t("admin.profile.username")}
              defaultValue={profile.username}
              maxLength={40}
            />
          </div>
          <InputArea
            id="bio"
            name="bio"
            label={t("admin.profile.bio")}
            defaultValue={profile.bio}
            maxLength={500}
            rows={4}
          />
          {longBio ? (
            <div className="space-y-4">
              <input type="hidden" name="longBioPresent" value="1" />
              <div className="flex items-center gap-1.5 text-sm font-medium text-admin-text">
                <span>{t("admin.profile.longBio")}</span>
                <InfoTip label={t("admin.advanced.about")} text={t("admin.profile.longBioHint")} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <InputArea
                  id="bioLongZh"
                  name="bioLongZh"
                  label={t("admin.profile.longBioZh")}
                  defaultValue={profile.bioLongZh}
                  maxLength={20000}
                  rows={8}
                />
                <InputArea
                  id="bioLongEn"
                  name="bioLongEn"
                  label={t("admin.profile.longBioEn")}
                  defaultValue={profile.bioLongEn}
                  maxLength={20000}
                  rows={8}
                />
              </div>
            </div>
          ) : null}
          <Input
            id="avatar"
            name="avatar"
            type="url"
            label={t("admin.profile.avatar")}
            defaultValue={profile.avatar}
            maxLength={2000}
          />
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-admin-text">{t("admin.profile.avatarShape")}</legend>
            <div className="admin-choice" role="radiogroup" aria-label={t("admin.profile.avatarShape")}>
              <label>
                <input
                  type="radio"
                  name="avatarShape"
                  value="circle"
                  defaultChecked={profile.avatarShape !== "square"}
                />
                {t("admin.profile.avatarCircle")}
              </label>
              <label>
                <input
                  type="radio"
                  name="avatarShape"
                  value="square"
                  defaultChecked={profile.avatarShape === "square"}
                />
                {t("admin.profile.avatarSquare")}
              </label>
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="location"
              name="location"
              label={t("admin.profile.location")}
              defaultValue={profile.location}
              maxLength={120}
            />
            <Input
              id="email"
              name="email"
              type="email"
              label={t("admin.profile.email")}
              defaultValue={profile.email}
              maxLength={120}
            />
          </div>
          <SubmitButton type="submit" variant="primary" pendingLabel={t("admin.common.saving")}>
            {t("admin.profile.save")}
          </SubmitButton>
        </form>
      </AdminSection>
    </>
  );
}
