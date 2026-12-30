import { beforeEach, expect, it, vi } from "vitest";
import { importDataAction } from "@/app/admin/actions";

const { write, backup, refresh, setCookie } = vi.hoisted(() => ({
  write: vi.fn(),
  backup: vi.fn(),
  refresh: vi.fn(),
  setCookie: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: refresh }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: "0123456789abcdef" }), set: setCookie }),
  headers: async () => new Headers(),
}));
vi.mock("@/lib/auth", () => ({ isAdminSession: async () => true }));
vi.mock("@/lib/admin-ui", () => ({
  getAdminUi: async () => ({
    t: (key: string, vars?: Record<string, string | number>) =>
      vars ? `${key}|${Object.entries(vars).map(([name, value]) => `${name}=${value}`).join("&")}` : key,
  }),
}));
vi.mock("@/lib/data", () => ({}));
vi.mock("@/lib/env", () => ({ getStore: async () => ({ importAll: write }) }));
vi.mock("@/lib/backup", () => ({ scheduleBackup: backup }));

beforeEach(() => {
  vi.resetAllMocks();
});

async function submit(json: string, expected: string) {
  const form = new FormData();
  form.set("_csrf", "0123456789abcdef");
  form.set("json", json);
  await expect(importDataAction(form)).rejects.toMatchObject({
    digest: expect.stringContaining(";/admin/data;"),
  });
  expect(setCookie.mock.calls.map((call) => call[1])).toEqual([expected]);
}

it("redirects with a single success flash after importing", async () => {
  await submit(
    '{"links":[]}',
    "ok:admin.data.imported|sections=admin.data.section.links",
  );
  expect(write).toHaveBeenCalledWith(expect.objectContaining({ links: [] }));
  expect(backup).toHaveBeenCalledOnce();
  expect(setCookie.mock.calls.map((call) => call[1]).join("\n")).not.toContain("invalidJson");
});

it("rejects malformed JSON before writing", async () => {
  await submit("{", "error:admin.data.invalidJson");
  expect(write).not.toHaveBeenCalled();
  expect(backup).not.toHaveBeenCalled();
});

it.each(["null", "[]", "42", '"text"', "true"])("rejects non-object JSON %s before writing", async (json) => {
  await submit(json, "error:admin.data.invalidJson");
  expect(write).not.toHaveBeenCalled();
  expect(refresh).not.toHaveBeenCalled();
  expect(backup).not.toHaveBeenCalled();
});

it("reports a storage failure and skips backup", async () => {
  write.mockRejectedValueOnce(new Error("storage"));
  await submit("{}", "error:admin.data.importFailed");
  expect(backup).not.toHaveBeenCalled();
});

it("names every section a file actually writes", async () => {
  await submit(
    '{"profile":{"name":"Ada"},"links":[],"projects":{"items":[]}}',
    "ok:admin.data.imported|sections=admin.data.section.profileadmin.data.listSepadmin.data.section.linksadmin.data.listSepadmin.data.section.projects",
  );
  expect(write).toHaveBeenCalledOnce();
});

it("says nothing was imported when the object has no known sections", async () => {
  await submit("{}", "ok:admin.data.importedNone");
  expect(write).toHaveBeenCalledWith({});
});

it("rethrows a redirect from the write instead of reporting invalid JSON", async () => {
  const redirectError = new Error("NEXT_REDIRECT");
  (redirectError as Error & { digest: string }).digest = "NEXT_REDIRECT;/admin/data;ok";
  write.mockImplementationOnce(() => {
    throw redirectError;
  });
  const form = new FormData();
  form.set("_csrf", "0123456789abcdef");
  form.set("json", '{"links":[]}');
  await expect(importDataAction(form)).rejects.toBe(redirectError);
  const flashes = setCookie.mock.calls.map((call) => String(call[1]));
  expect(flashes.some((value) => value.includes("invalidJson") || value.startsWith("error:"))).toBe(false);
});

it.each(["backup", "revalidation"])("keeps import success when %s fails", async (step) => {
  if (step === "backup") backup.mockRejectedValueOnce(new Error(step));
  else refresh.mockImplementationOnce(() => { throw new Error(step); });
  await submit('{"settings":{}}', "ok:admin.data.imported|sections=admin.data.section.settings");
  expect(write).toHaveBeenCalledOnce();
  expect(backup).toHaveBeenCalledOnce();
  expect(setCookie.mock.calls.map((call) => String(call[1])).some((value) => value.includes("invalidJson"))).toBe(false);
});
