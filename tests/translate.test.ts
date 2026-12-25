import { describe, expect, it, vi } from "vitest";
import { foldLegacyBody, pickPair } from "@/lib/localized";
import { extractTranslation, fillEmptyPair, type WorkersAi } from "@/lib/translate";

function aiReturning(text: string): WorkersAi {
  return {
    run: vi.fn(async () => ({ response: text })),
  };
}

describe("legacy body fold", () => {
  it("puts Chinese into the Chinese side and English into the English side", () => {
    expect(foldLegacyBody("你好，世界", "", "")).toEqual({ zh: "你好，世界", en: "" });
    expect(foldLegacyBody("Hello there", "", "")).toEqual({ zh: "", en: "Hello there" });
    expect(foldLegacyBody("# Hello\n\n[site](https://example.com)", "", "")).toEqual({
      zh: "",
      en: "# Hello\n\n[site](https://example.com)",
    });
    expect(foldLegacyBody("12345", "", "")).toEqual({ zh: "12345", en: "" });
  });

  it("does not overwrite a side that already has text", () => {
    expect(foldLegacyBody("Primary", "中文", "English")).toEqual({ zh: "中文", en: "English" });
    expect(foldLegacyBody("Primary", "", "English only")).toEqual({ zh: "", en: "English only" });
    expect(foldLegacyBody("Primary", "只有中文", "")).toEqual({ zh: "只有中文", en: "" });
    expect(foldLegacyBody("", "", "")).toEqual({ zh: "", en: "" });
  });
});

describe("public pair fallback", () => {
  it("reads only the two sides", () => {
    expect(pickPair("中文", "English", "en", true)).toBe("English");
    expect(pickPair("中文", "", "en", true)).toBe("中文");
    expect(pickPair("", "English", "zh-CN", true)).toBe("English");
    expect(pickPair("中文", "English", "en", false)).toBe("中文");
    expect(pickPair("", "English", "zh-CN", false)).toBe("English");
  });
});

describe("fill empty translation", () => {
  it("fills the empty side and leaves a filled pair untouched", async () => {
    const ai = aiReturning("A translated line");
    const filled = await fillEmptyPair(ai, "一行中文", "", { markdown: true, maxChars: 1000 });
    expect(filled).toEqual({ zh: "一行中文", en: "A translated line", status: "filled" });
    expect(ai.run).toHaveBeenCalledTimes(1);

    const both = await fillEmptyPair(ai, "中文", "English", { markdown: false, maxChars: 1000 });
    expect(both).toEqual({ zh: "中文", en: "English", status: "skipped" });
    expect(ai.run).toHaveBeenCalledTimes(1);
  });

  it("skips when there is no AI binding", async () => {
    const skipped = await fillEmptyPair(null, "", "Hello", { markdown: true, maxChars: 100 });
    expect(skipped).toEqual({ zh: "", en: "Hello", status: "skipped" });
  });

  it("keeps the original text when AI fails", async () => {
    const ai: WorkersAi = {
      run: vi.fn(async () => {
        throw new Error("unavailable");
      }),
    };
    const failed = await fillEmptyPair(ai, "原文", "", { markdown: true, maxChars: 100 });
    expect(failed).toEqual({ zh: "原文", en: "", status: "failed" });

    const empty: WorkersAi = { run: vi.fn(async () => ({ response: "   " })) };
    const blank = await fillEmptyPair(empty, "", "Hello", { markdown: false, maxChars: 100 });
    expect(blank).toEqual({ zh: "", en: "Hello", status: "failed" });
  });

  it("strips fences and a truncated reply is a failure", async () => {
    expect(extractTranslation({ response: "```md\n# Hi\n```" })).toBe("# Hi");
    expect(extractTranslation({ choices: [{ message: { content: "<think>secret</think>Done" } }] })).toBe("Done");
    const ai: WorkersAi = {
      run: vi.fn(async () => ({ response: "cut", choices: [{ finish_reason: "length" }] })),
    };
    const cut = await fillEmptyPair(ai, "很长", "", { markdown: true, maxChars: 20 });
    expect(cut.status).toBe("failed");
    expect(cut.en).toBe("");
  });
});
