#!/usr/bin/env node
/**
 * Date-based release version: YY.MM.DD.x (Singapore date, x = today's
 * successful production deploy count for this project, starting at 1).
 *
 * The next x is derived from today's existing git tags `vYY.MM.DD.*`
 * (max x + 1), so a number is only consumed when the deploy step that
 * follows this script succeeds and pushes the tag. Preview/dev builds
 * never run this and display the "dev" placeholder instead.
 *
 * This version is a release/display identity only. It is injected at
 * deploy time as Worker vars (APP_VERSION / APP_COMMIT / APP_DEPLOYED_AT)
 * and as the Cloudflare Worker version tag `vYY.MM.DD.x`. It must never
 * be written into package.json, which keeps its semver value.
 *
 * Usage: node scripts/release-version.mjs [--require-clean] [--no-fetch]
 * Prints JSON {version, tag, commit, deployedAt} and, in GitHub Actions,
 * appends to $GITHUB_OUTPUT and $GITHUB_ENV.
 */
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";

const args = new Set(process.argv.slice(2));

function git(...argv) {
    return execFileSync("git", argv, { encoding: "utf8" }).trim();
}

if (args.has("--require-clean") && git("status", "--porcelain")) {
    console.error("release-version: working tree is dirty; deploy only from a clean, pushed commit");
    process.exit(1);
}

if (!args.has("--no-fetch")) {
    try {
        git("fetch", "--tags", "--quiet");
    } catch {
        // Offline or no credentials: fall back to local tags.
    }
}

const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Singapore",
        year: "2-digit",
        month: "2-digit",
        day: "2-digit",
    })
        .formatToParts(new Date())
        .filter((p) => p.type !== "literal")
        .map((p) => [p.type, p.value]),
);
const datePart = `${parts.year}.${parts.month}.${parts.day}`;
const pattern = new RegExp(`^v${datePart.replaceAll(".", "\\.")}\\.(\\d+)$`);

let max = 0;
for (const tag of git("tag", "--list", `v${datePart}.*`).split("\n")) {
    const match = pattern.exec(tag.trim());
    if (match) max = Math.max(max, Number(match[1]));
}

const version = `${datePart}.${max + 1}`;
const result = {
    version,
    tag: `v${version}`,
    commit: process.env.GITHUB_SHA || git("rev-parse", "HEAD"),
    deployedAt: new Date().toISOString(),
};

if (process.env.GITHUB_OUTPUT) {
    appendFileSync(
        process.env.GITHUB_OUTPUT,
        `version=${result.version}\ntag=${result.tag}\ncommit=${result.commit}\ndeployed_at=${result.deployedAt}\n`,
    );
}
if (process.env.GITHUB_ENV) {
    appendFileSync(
        process.env.GITHUB_ENV,
        [
            `APP_VERSION=${result.version}`,
            `APP_TAG=${result.tag}`,
            `APP_COMMIT=${result.commit}`,
            `APP_DEPLOYED_AT=${result.deployedAt}`,
            `NEXT_PUBLIC_APP_VERSION=${result.version}`,
            `VITE_APP_VERSION=${result.version}`,
            "",
        ].join("\n"),
    );
}

console.log(JSON.stringify(result));
