import { describe, expect, it } from "vitest";
import { renderMarkdown, safeHref, safeImageSrc } from "@/lib/markdown";

describe("markdown XSS", () => {
  it("escapes raw HTML", () => {
    const html = renderMarkdown("<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;img");
    expect(html).not.toMatch(/<[^>]*onerror/i);
  });

  it("drops javascript, data, and broken link urls", () => {
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("JaVaScRiPt:alert(1)")).toBeNull();
    expect(safeHref("data:text/html,hi")).toBeNull();
    expect(safeHref("https://user:pass@example.com/")).toBeNull();
    expect(safeHref('https://example.com/"onclick=1')).toBeNull();
    const html = renderMarkdown(
      '[click](javascript:alert(1)) [data](data:text/html,hi) [ok](https://example.com/a)',
    );
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("data:text");
    expect(html).toContain('href="https://example.com/a"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html.match(/<a /g)?.length).toBe(1);
  });

  it("allows mailto and rejects other schemes", () => {
    expect(renderMarkdown("[me](mailto:ada@example.com)")).toContain('href="mailto:ada@example.com"');
    expect(renderMarkdown("[x](ftp://example.com/a)")).not.toContain("<a ");
  });

  it("allows https images only", () => {
    expect(safeImageSrc("http://cdn.example/a.png")).toBeNull();
    expect(safeImageSrc("javascript:alert(1)")).toBeNull();
    const html = renderMarkdown(
      "![alt](http://cdn.example/a.png)\n\n![ok](https://cdn.example/a.png)",
    );
    expect(html.match(/<img /g)?.length).toBe(1);
    expect(html).toContain('src="https://cdn.example/a.png"');
    expect(html).toContain('alt="ok"');
    expect(html).not.toContain("onerror");
  });

  it("escapes markup inside code, alt text, and link labels", () => {
    const html = renderMarkdown(
      '`<script>`\n\n```\n<img onerror=alert(1)>\n```\n\n[a<b>](https://example.com/a)\n\n![<script>](https://cdn.example/a.png)',
    );
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;b&gt;");
  });

  it("renders the supported block and inline forms", () => {
    const html = renderMarkdown(
      "# Title\n\nHello **bold** and *italic*.\n\n- one\n- two\n\n1. a\n2. b\n\n> quoted\n\n`code`",
    );
    expect(html).toContain("<h2>");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<em>italic</em>");
    expect(html).toContain("<ul>");
    expect(html).toContain("<ol>");
    expect(html).toContain("<blockquote>");
    expect(html).toContain("<code>code</code>");
  });
});
