import { escapeHtml } from "./security";

/**
 * Small markdown renderer for the long intro.
 * Raw HTML is escaped. Links are http(s) or mailto only. Images are https only.
 * Output is a fragment of tags we emit ourselves — safe to inject as HTML.
 *
 * Supported: paragraphs, headings, bold, italic, links, images, lists,
 * blockquotes, fenced code, inline code.
 * A leading # becomes h2 so the profile name stays the page's only h1.
 */

type Block =
  | { type: "code"; text: string }
  | { type: "heading"; level: number; text: string }
  | { type: "quote"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "p"; text: string };

export function safeHref(raw: string): string | null {
  const url = raw.trim();
  if (!url || /[\u0000-\u001F\s<>"']/.test(url)) return null;
  if (/^mailto:/i.test(url)) {
    const addr = url.slice(7).split("?")[0] || "";
    if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(addr)) return null;
    return `mailto:${addr}`;
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  return parsed.href;
}

export function safeImageSrc(raw: string): string | null {
  const href = safeHref(raw);
  if (!href || !href.startsWith("https:")) return null;
  return href;
}

export function renderMarkdown(source: string): string {
  const text = String(source || "").replace(/\r\n?/g, "\n");
  if (!text.trim()) return "";
  return parseBlocks(text).map(renderBlock).join("");
}

function renderBlock(block: Block): string {
  switch (block.type) {
    case "code":
      return `<pre class="md-pre"><code>${escapeHtml(block.text)}</code></pre>`;
    case "heading": {
      const level = Math.min(block.level + 1, 6);
      return `<h${level}>${renderInline(block.text)}</h${level}>`;
    }
    case "quote":
      return `<blockquote>${parseBlocks(block.text).map(renderBlock).join("")}</blockquote>`;
    case "ul":
      return `<ul>${block.items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</ul>`;
    case "ol":
      return `<ol>${block.items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</ol>`;
    default:
      return `<p>${renderInline(block.text)}</p>`;
  }
}

function isBlockStart(line: string): boolean {
  return (
    /^```/.test(line) ||
    /^#{1,6}\s+/.test(line) ||
    /^>\s?/.test(line) ||
    /^\s*[-*]\s+/.test(line) ||
    /^\s*\d+\.\s+/.test(line)
  );
}

function parseBlocks(src: string): Block[] {
  const lines = src.split("\n");
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (line.trim() === "") {
      i += 1;
      continue;
    }
    if (/^```/.test(line)) {
      const buf: string[] = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i] ?? "")) {
        buf.push(lines[i] ?? "");
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: "code", text: buf.join("\n") });
      continue;
    }
    const heading = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading) {
      blocks.push({ type: "heading", level: heading[1]!.length, text: heading[2] || "" });
      i += 1;
      continue;
    }
    if (/^>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i] ?? "")) {
        buf.push((lines[i] ?? "").replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "quote", text: buf.join("\n") });
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i] ?? "")) {
        items.push((lines[i] ?? "").replace(/^\s*[-*]\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "ul", items });
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i] ?? "")) {
        items.push((lines[i] ?? "").replace(/^\s*\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "ol", items });
      continue;
    }
    const buf = [line];
    i += 1;
    while (i < lines.length && (lines[i] ?? "").trim() !== "" && !isBlockStart(lines[i] ?? "")) {
      buf.push(lines[i] ?? "");
      i += 1;
    }
    blocks.push({ type: "p", text: buf.join(" ") });
  }
  return blocks;
}

type LinkSpan = { label: string; url: string; end: number };

function parseLink(raw: string, start: number): LinkSpan | null {
  if (raw[start] !== "[") return null;
  const labelEnd = raw.indexOf("]", start + 1);
  if (labelEnd < 0 || raw[labelEnd + 1] !== "(") return null;
  const urlEnd = raw.indexOf(")", labelEnd + 2);
  if (urlEnd < 0) return null;
  return {
    label: raw.slice(start + 1, labelEnd),
    url: raw.slice(labelEnd + 2, urlEnd),
    end: urlEnd + 1,
  };
}

/** Inline markdown. `raw` is unescaped source. Every text node is escaped on the way out. */
export function renderInline(raw: string): string {
  let out = "";
  let i = 0;
  while (i < raw.length) {
    if (raw[i] === "`") {
      const end = raw.indexOf("`", i + 1);
      if (end > i) {
        out += `<code>${escapeHtml(raw.slice(i + 1, end))}</code>`;
        i = end + 1;
        continue;
      }
    }
    if (raw.startsWith("![", i)) {
      const parsed = parseLink(raw, i + 1);
      if (parsed) {
        const src = safeImageSrc(parsed.url);
        if (src) {
          out += `<img src="${escapeHtml(src)}" alt="${escapeHtml(parsed.label)}" loading="lazy" />`;
        } else {
          out += escapeHtml(raw.slice(i, parsed.end));
        }
        i = parsed.end;
        continue;
      }
    }
    if (raw[i] === "[") {
      const parsed = parseLink(raw, i);
      if (parsed) {
        const href = safeHref(parsed.url);
        const label = renderInline(parsed.label);
        if (href) {
          const extra = href.startsWith("mailto:") ? "" : ` target="_blank" rel="noopener noreferrer"`;
          out += `<a href="${escapeHtml(href)}"${extra}>${label}</a>`;
        } else {
          out += label;
        }
        i = parsed.end;
        continue;
      }
    }
    if (raw.startsWith("***", i) || raw.startsWith("___", i)) {
      const marker = raw.slice(i, i + 3);
      const end = raw.indexOf(marker, i + 3);
      if (end > i + 3) {
        out += `<strong><em>${renderInline(raw.slice(i + 3, end))}</em></strong>`;
        i = end + 3;
        continue;
      }
    }
    if (raw.startsWith("**", i) || raw.startsWith("__", i)) {
      const marker = raw.slice(i, i + 2);
      const end = raw.indexOf(marker, i + 2);
      if (end > i + 2) {
        out += `<strong>${renderInline(raw.slice(i + 2, end))}</strong>`;
        i = end + 2;
        continue;
      }
    }
    if ((raw[i] === "*" || raw[i] === "_") && raw[i + 1] !== raw[i]) {
      const marker = raw[i]!;
      const end = raw.indexOf(marker, i + 1);
      if (end > i + 1 && !raw.slice(i + 1, end).includes("\n")) {
        out += `<em>${renderInline(raw.slice(i + 1, end))}</em>`;
        i = end + 1;
        continue;
      }
    }
    const next = nextSpecial(raw, i + 1);
    out += escapeHtml(raw.slice(i, next));
    i = next;
  }
  return out;
}

function nextSpecial(raw: string, from: number): number {
  for (let j = from; j < raw.length; j += 1) {
    const ch = raw[j];
    if (ch === "`" || ch === "[" || ch === "*" || ch === "_" || ch === "!") return j;
  }
  return raw.length;
}
