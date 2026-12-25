/**
 * Fill one empty language side on admin save.
 * Workers AI binding is optional: local tests and missing bindings skip.
 * One attempt. A failure leaves the text unchanged.
 *
 * Model: @cf/google/gemma-4-26b-a4b-it
 * Instruction model, still on the Workers Free catalog (10,000 Neurons/day).
 * Dedicated translation models such as m2m100 rewrite Markdown links and images,
 * so this uses an instruction prompt that keeps that syntax. Llama 3.2 1B/3B
 * were removed from Workers AI on 2026-11-20.
 * Thinking is turned off so a bio save stays inside the free neuron budget.
 */

export const TRANSLATE_MODEL = "@cf/google/gemma-4-26b-a4b-it";

export type WorkersAi = {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
};

export type FillStatus = "filled" | "skipped" | "failed";

const SYSTEM = [
  "You translate between Chinese and English.",
  "Preserve Markdown exactly: headings, lists, emphasis, inline code, fenced code blocks,",
  "line breaks, links [label](url), and images ![alt](url).",
  "Do not change URLs, do not add links, and do not drop images.",
  "Output only the translation. No title, no quotes, no commentary.",
].join(" ");

export async function fillEmptyPair(
  ai: WorkersAi | null | undefined,
  zh: string,
  en: string,
  options: { markdown: boolean; maxChars: number },
): Promise<{ zh: string; en: string; status: FillStatus }> {
  const hasZh = Boolean(zh.trim());
  const hasEn = Boolean(en.trim());
  if (hasZh === hasEn) return { zh, en, status: "skipped" };
  if (!ai || typeof ai.run !== "function") return { zh, en, status: "skipped" };

  const source = hasZh ? zh : en;
  const target = hasZh ? "English" : "Chinese";
  try {
    const raw = await ai.run(TRANSLATE_MODEL, {
      messages: [
        {
          role: "system",
          content: options.markdown
            ? SYSTEM
            : "You translate between Chinese and English. Output only the translation. No quotes or commentary.",
        },
        { role: "user", content: `Translate into ${target}.\n\n${source}` },
      ],
      temperature: 0.1,
      max_tokens: Math.min(8192, Math.max(128, Math.ceil(source.length * 1.5))),
      chat_template_kwargs: { enable_thinking: false },
    });
    if (wasTruncated(raw)) return { zh, en, status: "failed" };
    const text = extractTranslation(raw).slice(0, options.maxChars);
    if (!text.trim()) return { zh, en, status: "failed" };
    if (hasZh) return { zh, en: text, status: "filled" };
    return { zh: text, en, status: "filled" };
  } catch {
    return { zh, en, status: "failed" };
  }
}

export function extractTranslation(raw: unknown): string {
  const text = pullText(raw)
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/◁think▷[\s\S]*?◁\/think▷/g, "")
    .trim();
  const fenced = text.match(/^```[a-zA-Z0-9]*\n([\s\S]*?)\n```$/);
  const body = (fenced ? fenced[1] : text).trim();
  if (
    (body.startsWith('"') && body.endsWith('"')) ||
    (body.startsWith("「") && body.endsWith("」"))
  ) {
    return body.slice(1, -1).trim();
  }
  return body;
}

function pullText(raw: unknown): string {
  if (typeof raw === "string") return raw;
  if (!raw || typeof raw !== "object") return "";
  const obj = raw as Record<string, unknown>;
  if (typeof obj.response === "string") return obj.response;
  if (obj.result && typeof obj.result === "object") {
    const nested = (obj.result as Record<string, unknown>).response;
    if (typeof nested === "string") return nested;
  }
  const choices = obj.choices;
  if (Array.isArray(choices) && choices[0] && typeof choices[0] === "object") {
    const choice = choices[0] as Record<string, unknown>;
    const message = choice.message;
    if (message && typeof message === "object") {
      const content = (message as Record<string, unknown>).content;
      if (typeof content === "string") return content;
    }
    if (typeof choice.text === "string") return choice.text;
  }
  return "";
}

function wasTruncated(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const obj = raw as Record<string, unknown>;
  if (obj.finish_reason === "length") return true;
  const choices = obj.choices;
  if (Array.isArray(choices) && choices[0] && typeof choices[0] === "object") {
    return (choices[0] as Record<string, unknown>).finish_reason === "length";
  }
  return false;
}
