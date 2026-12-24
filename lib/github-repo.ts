/**
 * GitHub repo stars + archived flag, cached in KV.
 * Success is fresh for 6 hours. A failed fetch keeps the previous snapshot
 * and is not retried for 1 hour. There is no token and no retry loop.
 */

export const GITHUB_FRESH_MS = 6 * 60 * 60 * 1000;
export const GITHUB_BACKOFF_MS = 60 * 60 * 1000;

export type GithubRepoSpec = { owner: string; repo: string };

export type GithubCacheEntry = {
  stars: number | null;
  archived: boolean;
  /** Last successful fetch. Null when we have never succeeded. */
  fetchedAt: string | null;
  /** Last failed attempt. Null after a success. */
  failedAt: string | null;
};

export type GithubKv = {
  get(key: string, type?: "text"): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
};

const NAME_RE = /^[A-Za-z0-9._-]{1,100}$/;

export function githubCacheKey(owner: string, repo: string): string {
  return `github:repo:${owner.toLowerCase()}/${repo.toLowerCase()}`;
}

export function parseGithubRepo(input: string | null | undefined): GithubRepoSpec | null {
  const raw = (input || "").trim();
  if (!raw) return null;
  let owner = "";
  let repo = "";
  const ssh = /^git@github\.com:([^/\s]+)\/([^/\s]+?)(?:\.git)?$/i.exec(raw);
  if (ssh) {
    owner = ssh[1] || "";
    repo = ssh[2] || "";
  } else if (/^[\w.-]+\/[\w.-]+$/.test(raw) && !raw.includes("github.com")) {
    const [o, r] = raw.split("/");
    owner = o || "";
    repo = (r || "").replace(/\.git$/i, "");
  } else {
    try {
      const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      const url = new URL(withProto);
      const host = url.hostname.toLowerCase();
      if (host !== "github.com" && host !== "www.github.com") return null;
      const parts = url.pathname.split("/").filter(Boolean);
      if (parts.length < 2) return null;
      owner = parts[0] || "";
      repo = (parts[1] || "").replace(/\.git$/i, "");
    } catch {
      return null;
    }
  }
  if (!NAME_RE.test(owner) || !NAME_RE.test(repo)) return null;
  if (owner === "." || owner === ".." || repo === "." || repo === "..") return null;
  return { owner, repo };
}

export function emptyGithubCache(): GithubCacheEntry {
  return { stars: null, archived: false, fetchedAt: null, failedAt: null };
}

export function parseGithubCache(raw: string | null): GithubCacheEntry | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<GithubCacheEntry>;
    const stars =
      typeof parsed.stars === "number" && Number.isFinite(parsed.stars) && parsed.stars >= 0
        ? Math.floor(parsed.stars)
        : null;
    return {
      stars,
      archived: parsed.archived === true,
      fetchedAt: typeof parsed.fetchedAt === "string" && parsed.fetchedAt ? parsed.fetchedAt : null,
      failedAt: typeof parsed.failedAt === "string" && parsed.failedAt ? parsed.failedAt : null,
    };
  } catch {
    return null;
  }
}

function ageMs(iso: string | null, now: number): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  return now - ms;
}

/**
 * `use` — serve the cache and do not call GitHub.
 * `fetch` — cache missing, success older than 6h, and no failure inside the last hour.
 */
export function githubCacheDecision(entry: GithubCacheEntry | null, now: number): "use" | "fetch" {
  if (!entry) return "fetch";
  const fresh = ageMs(entry.fetchedAt, now);
  if (fresh !== null && fresh >= 0 && fresh < GITHUB_FRESH_MS) return "use";
  const failed = ageMs(entry.failedAt, now);
  if (failed !== null && failed >= 0 && failed < GITHUB_BACKOFF_MS) return "use";
  return "fetch";
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

async function fetchRepo(
  spec: GithubRepoSpec,
  fetchImpl: FetchLike,
): Promise<{ ok: true; stars: number; archived: boolean } | { ok: false }> {
  try {
    const res = await fetchImpl(
      `https://api.github.com/repos/${encodeURIComponent(spec.owner)}/${encodeURIComponent(spec.repo)}`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "LinkBio-workers",
          "X-GitHub-Api-Version": "2022-11-28",
        },
      },
    );
    if (!res.ok) return { ok: false };
    const json = (await res.json()) as { stargazers_count?: unknown; archived?: unknown };
    if (typeof json.stargazers_count !== "number" || !Number.isFinite(json.stargazers_count)) {
      return { ok: false };
    }
    return {
      ok: true,
      stars: Math.max(0, Math.floor(json.stargazers_count)),
      archived: json.archived === true,
    };
  } catch {
    return { ok: false };
  }
}

export async function readGithubRepo(options: {
  kv: GithubKv;
  spec: GithubRepoSpec;
  now?: number;
  fetchImpl?: FetchLike;
}): Promise<GithubCacheEntry> {
  const now = options.now ?? Date.now();
  const fetchImpl = options.fetchImpl ?? fetch;
  const key = githubCacheKey(options.spec.owner, options.spec.repo);
  const existing = parseGithubCache(await options.kv.get(key, "text"));
  if (githubCacheDecision(existing, now) === "use") {
    return existing ?? emptyGithubCache();
  }
  const fetched = await fetchRepo(options.spec, fetchImpl);
  if (fetched.ok) {
    const next: GithubCacheEntry = {
      stars: fetched.stars,
      archived: fetched.archived,
      fetchedAt: new Date(now).toISOString(),
      failedAt: null,
    };
    await options.kv.put(key, JSON.stringify(next));
    return next;
  }
  const next: GithubCacheEntry = {
    stars: existing?.stars ?? null,
    archived: existing?.archived ?? false,
    fetchedAt: existing?.fetchedAt ?? null,
    failedAt: new Date(now).toISOString(),
  };
  await options.kv.put(key, JSON.stringify(next));
  return next;
}
