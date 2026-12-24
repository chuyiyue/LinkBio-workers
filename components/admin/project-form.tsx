import { LinkButton } from "@/components/base/button";
import { Input, InputArea } from "@/components/base/field";
import { AdminSelect } from "@/components/admin/admin-select";
import { SubmitButton } from "@/components/base/submit-button";
import { SwitchField } from "@/components/base/switch";
import { InfoTip } from "@/components/admin/info-tip";
import { CSRF_FIELD } from "@/lib/security";
import type { ProjectCategory, ProjectItem } from "@/lib/types";
import type { TranslateFn } from "@/lib/i18n";

export function ProjectFields({
  csrf,
  t,
  item,
  categories,
  bilingual,
  submitLabel,
}: {
  csrf: string;
  t: TranslateFn;
  item?: ProjectItem;
  categories: ProjectCategory[];
  bilingual: boolean;
  submitLabel: string;
}) {
  return (
    <div className="space-y-4">
      <input type="hidden" name={CSRF_FIELD} value={csrf} />
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      {bilingual ? <input type="hidden" name="bilingualPresent" value="1" /> : null}
      <Input
        id="name"
        name="name"
        label={t("admin.projects.name")}
        defaultValue={item?.name ?? ""}
        required
        maxLength={80}
      />
      {bilingual ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Input id="nameZh" name="nameZh" label={t("admin.projects.nameZh")} defaultValue={item?.nameZh ?? ""} maxLength={80} />
          <Input id="nameEn" name="nameEn" label={t("admin.projects.nameEn")} defaultValue={item?.nameEn ?? ""} maxLength={80} />
        </div>
      ) : null}
      <InputArea
        id="summary"
        name="summary"
        label={t("admin.projects.summary")}
        defaultValue={item?.summary ?? ""}
        maxLength={1000}
        rows={4}
      />
      {bilingual ? (
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 text-sm text-admin-text">
            <span>{t("admin.advanced.bilingual")}</span>
            <InfoTip label={t("admin.advanced.about")} text={t("admin.advanced.bilingualHint")} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <InputArea id="summaryZh" name="summaryZh" label={t("admin.projects.summaryZh")} defaultValue={item?.summaryZh ?? ""} maxLength={1000} rows={3} />
            <InputArea id="summaryEn" name="summaryEn" label={t("admin.projects.summaryEn")} defaultValue={item?.summaryEn ?? ""} maxLength={1000} rows={3} />
          </div>
        </div>
      ) : null}
      <AdminSelect
        id="categoryId"
        name="categoryId"
        label={t("admin.projects.category")}
        defaultValue={item?.categoryId || categories[0]?.id}
        options={categories.map((cat) => ({ value: cat.id, label: cat.name || t("admin.stats.empty") }))}
      />
      <Input id="logo" name="logo" type="url" label={t("admin.projects.logo")} defaultValue={item?.logo ?? ""} maxLength={2000} placeholder="https://" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input id="website" name="website" type="url" label={t("admin.projects.website")} defaultValue={item?.website ?? ""} maxLength={2000} placeholder="https://" />
        <Input id="github" name="github" type="url" label={t("admin.projects.github")} defaultValue={item?.github ?? ""} maxLength={2000} placeholder="https://github.com/owner/repo" />
      </div>
      <SwitchField name="enabled" defaultChecked={item ? item.enabled : true}>
        {t("admin.projects.enabled")}
      </SwitchField>
      <div className="admin-form-actions">
        <SubmitButton type="submit" variant="primary" pendingLabel={t("admin.common.saving")}>
          {submitLabel}
        </SubmitButton>
        <LinkButton href="/admin/projects" variant="outline" size="md">
          {t("admin.projects.back")}
        </LinkButton>
      </div>
    </div>
  );
}

export function CategoryFields({
  csrf,
  t,
  item,
  bilingual,
  submitLabel,
}: {
  csrf: string;
  t: TranslateFn;
  item?: ProjectCategory;
  bilingual: boolean;
  submitLabel: string;
}) {
  return (
    <div className="space-y-4">
      <input type="hidden" name={CSRF_FIELD} value={csrf} />
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      {bilingual ? <input type="hidden" name="bilingualPresent" value="1" /> : null}
      <Input
        id="name"
        name="name"
        label={t("admin.projects.categoryName")}
        defaultValue={item?.name ?? ""}
        required
        maxLength={80}
      />
      {bilingual ? (
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 text-sm text-admin-text">
            <span>{t("admin.advanced.bilingual")}</span>
            <InfoTip label={t("admin.advanced.about")} text={t("admin.advanced.bilingualHint")} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input id="textZh" name="textZh" label={t("admin.projects.nameZh")} defaultValue={item?.nameZh ?? ""} maxLength={80} />
            <Input id="textEn" name="textEn" label={t("admin.projects.nameEn")} defaultValue={item?.nameEn ?? ""} maxLength={80} />
          </div>
        </div>
      ) : null}
      <div className="admin-form-actions">
        <SubmitButton type="submit" variant="primary" pendingLabel={t("admin.common.saving")}>
          {submitLabel}
        </SubmitButton>
        <LinkButton href="/admin/projects" variant="outline" size="md">
          {t("admin.projects.back")}
        </LinkButton>
      </div>
    </div>
  );
}
