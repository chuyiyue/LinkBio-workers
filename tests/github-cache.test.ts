import { describe, expect, it } from "vitest";
import {
  GITHUB_BACKOFF_MS,
  GITHUB_FRESH_MS,
  githubCacheDecision,
  parseGithubRepo,
  readGithubRepo,
  type GithubCacheEntry,
} from "@/lib/github-repo";
import { FakeKv } from "./helpers/fake-kv";

const NOW = Date.parse("2026-06-01T00:00:00.000Z");

function entry(partial: Partial<GithubCacheEntry>): GithubCacheEntry {
  return {
    stars: null,
    archived: false,
    fetchedAt: null,
    failedAt: null,
    ...partial,
  };
}

describe("github cache decision", () => {
  it("fetches when there is no cache", () => {
    expect(githubCacheDecision(null, NOW)).toBe("fetch");
  });

  it("uses a successful cache inside 6 hours", () => {
    const fresh = entry({ stars: 3, fetchedAt: new Date(NOW - 60_000).toISOString() });
    expect(githubCacheDecision(fresh, NOW)).toBe("use");
  });

  it("fetches again after the success TTL", () => {
    const stale = entry({
      stars: 3,
      fetchedAt: new Date(NOW - GITHUB_FRESH_MS - 1000).toISOString(),
    });
    expect(githubCacheDecision(stale, NOW)).toBe("fetch");
  });

  it("does not retry inside the failure backoff window", () => {
    const backedOff = entry({
      stars: 9,
      fetchedAt: new Date(NOW - GITHUB_FRESH_MS - 1000).toISOString(),
      failedAt: new Date(NOW - 60_000).toISOString(),
    });
    expect(githubCacheDecision(backedOff, NOW)).toBe("use");
    const after = entry({
      ...backedOff,
      failedAt: new Date(NOW - GITHUB_BACKOFF_MS - 1000).toISOString(),
    });
    expect(githubCacheDecision(after, NOW)).toBe("fetch");
  });
});

describe("readGithubRepo", () => {
  it("does not call GitHub when the cache is fresh", async () => {
    const kv = new FakeKv();
    const cached = entry({
      stars: 12,
      archived: false,
      fetchedAt: new Date(NOW - 1000).toISOString(),
    });
    kv.seed("github:repo:acme/widget", JSON.stringify(cached));
    let calls = 0;
    const result = await readGithubRepo({
      kv: kv.asNamespace() as never,
      spec: { owner: "Acme", repo: "Widget" },
      now: NOW,
      fetchImpl: async () => {
        calls += 1;
        throw new Error("should not fetch");
      },
    });
    expect(calls).toBe(0);
    expect(result.stars).toBe(12);
  });

  it("fetches when the success is older than 6 hours", async () => {
    const kv = new FakeKv();
    kv.seed(
      "github:repo:acme/widget",
      JSON.stringify(
        entry({
          stars: 1,
          fetchedAt: new Date(NOW - GITHUB_FRESH_MS - 5000).toISOString(),
        }),
      ),
    );
    let calls = 0;
    const result = await readGithubRepo({
      kv: kv.asNamespace() as never,
      spec: { owner: "acme", repo: "widget" },
      now: NOW,
      fetchImpl: async () => {
        calls += 1;
        return new Response(JSON.stringify({ stargazers_count: 40, archived: true }), { status: 200 });
      },
    });
    expect(calls).toBe(1);
    expect(result.stars).toBe(40);
    expect(result.archived).toBe(true);
    expect(result.failedAt).toBeNull();
  });

  it("keeps the old snapshot and backs off after a failure", async () => {
    const kv = new FakeKv();
    kv.seed(
      "github:repo:acme/widget",
      JSON.stringify(
        entry({
          stars: 7,
          archived: false,
          fetchedAt: new Date(NOW - GITHUB_FRESH_MS - 5000).toISOString(),
        }),
      ),
    );
    let calls = 0;
    const fetchImpl = async () => {
      calls += 1;
      return new Response("nope", { status: 500 });
    };
    const failed = await readGithubRepo({
      kv: kv.asNamespace() as never,
      spec: { owner: "acme", repo: "widget" },
      now: NOW,
      fetchImpl,
    });
    expect(calls).toBe(1);
    expect(failed.stars).toBe(7);
    expect(failed.archived).toBe(false);
    expect(failed.failedAt).toBe(new Date(NOW).toISOString());

    const again = await readGithubRepo({
      kv: kv.asNamespace() as never,
      spec: { owner: "acme", repo: "widget" },
      now: NOW + 30 * 60 * 1000,
      fetchImpl,
    });
    expect(calls).toBe(1);
    expect(again.stars).toBe(7);
  });

  it("records a failure with no stars and does not retry inside an hour", async () => {
    const kv = new FakeKv();
    let calls = 0;
    const fetchImpl = async () => {
      calls += 1;
      throw new Error("network");
    };
    const first = await readGithubRepo({
      kv: kv.asNamespace() as never,
      spec: { owner: "acme", repo: "widget" },
      now: NOW,
      fetchImpl,
    });
    expect(first.stars).toBeNull();
    expect(calls).toBe(1);
    await readGithubRepo({
      kv: kv.asNamespace() as never,
      spec: { owner: "acme", repo: "widget" },
      now: NOW + 10 * 60 * 1000,
      fetchImpl,
    });
    expect(calls).toBe(1);
  });
});

describe("parseGithubRepo", () => {
  it("accepts owner/repo and github urls", () => {
    expect(parseGithubRepo("acme/widget")).toEqual({ owner: "acme", repo: "widget" });
    expect(parseGithubRepo("https://github.com/acme/widget")).toEqual({ owner: "acme", repo: "widget" });
    expect(parseGithubRepo("https://github.com/acme/widget.git")).toEqual({
      owner: "acme",
      repo: "widget",
    });
    expect(parseGithubRepo("https://github.com/acme/widget/issues")).toEqual({
      owner: "acme",
      repo: "widget",
    });
  });

  it("rejects other hosts", () => {
    expect(parseGithubRepo("https://gitlab.com/acme/widget")).toBeNull();
    expect(parseGithubRepo("")).toBeNull();
  });
});
