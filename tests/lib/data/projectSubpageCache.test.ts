import { beforeEach, describe, expect, it, vi } from "vitest";

import { buildDirectoryPipeline, DIRECTORY_PAGE_SIZE } from "@/components/projects/collectionPipeline";
import type { LiveProject } from "@/lib/projects/types";
import { liveProject } from "../projects/fixtures";

/**
 * Performance remediation, Phase A/B. A faithful stand-in for the Next.js Data
 * Cache's behavior that matters here: entries are stored as JSON, reads return
 * a fresh copy, and an entry over 2 MB is NOT stored ("Failed to set Next.js
 * data cache ... items over 2MB can not be cached") — the call still succeeds,
 * it just never hits next time. `getLiveProjects` is mocked with a counter so
 * "provider work" is measured exactly: every call is one full rebuild of the
 * project list from provider data.
 */
const DATA_CACHE_LIMIT_BYTES = 2 * 1024 * 1024;
const cacheState = vi.hoisted(() => ({ store: new Map<string, string>(), writeFailures: 0, lastOptions: undefined as unknown, available: true }));
const getLiveProjectsMock = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({
  unstable_cache: (fn: (...args: unknown[]) => Promise<unknown>, keyParts: string[], options: unknown) => async (...args: unknown[]) => {
    if (!cacheState.available) throw new Error("Invariant: incrementalCache missing in unstable_cache");
    cacheState.lastOptions = options;
    const key = JSON.stringify([keyParts, args]);
    const hit = cacheState.store.get(key);
    if (hit !== undefined) return JSON.parse(hit);
    const value = await fn(...args);
    const serialized = JSON.stringify(value);
    if (Buffer.byteLength(serialized) > DATA_CACHE_LIMIT_BYTES) cacheState.writeFailures += 1;
    else cacheState.store.set(key, serialized);
    return value;
  },
}));
vi.mock("@/lib/projects/service", () => ({ getLiveProjects: getLiveProjectsMock }));

/** ~1,000-project-scale list: far over 2 MB as JSON, like production (2,575,175 B measured). */
function bigProjectList(count = 60): LiveProject[] {
  return Array.from({ length: count }, (_, i) =>
    liveProject({
      id: `project-${i}`,
      slug: `project-${i}`,
      identity: { ...liveProject().identity, name: `Project ${i}`, description: `${"description text ".repeat(2600)}#${i}` },
      market: { ...liveProject().market, tvlUsd: 1_000_000 - i * 1_000 },
    })
  );
}

const jsonBytes = (v: unknown) => Buffer.byteLength(JSON.stringify(v));

beforeEach(() => {
  cacheState.store.clear();
  cacheState.writeFailures = 0;
  cacheState.available = true;
  getLiveProjectsMock.mockReset();
  vi.resetModules();
});

describe("oversized Data Cache item (root cause)", () => {
  it("the previous pattern, unstable_cache(getLiveProjects), never stores an over-2MB list, so every call rebuilds it", async () => {
    const projects = bigProjectList();
    expect(jsonBytes(projects)).toBeGreaterThan(DATA_CACHE_LIMIT_BYTES);
    getLiveProjectsMock.mockResolvedValue(projects);
    const { unstable_cache } = await import("next/cache");
    const oldStyle = unstable_cache(async () => getLiveProjectsMock(), ["project-subpage:live-projects"], { revalidate: 300 });

    await oldStyle();
    await oldStyle();
    await oldStyle();

    expect(getLiveProjectsMock).toHaveBeenCalledTimes(3); // before: one full rebuild per call
    expect(cacheState.writeFailures).toBe(3);
  });
});

describe("getCachedLiveProjects (compressed entry)", () => {
  it("stores the over-2MB list, with no write failure, and rebuilds it only once across requests", async () => {
    const projects = bigProjectList();
    getLiveProjectsMock.mockResolvedValue(projects);
    const { getCachedLiveProjects } = await import("@/lib/data/projectSubpageCache");

    const first = await getCachedLiveProjects();
    const second = await getCachedLiveProjects();
    const third = await getCachedLiveProjects();

    expect(getLiveProjectsMock).toHaveBeenCalledTimes(1); // after: one rebuild, then cache hits
    expect(cacheState.writeFailures).toBe(0);
    expect(cacheState.store.size).toBe(1);
    for (const result of [first, second, third]) expect(result).toEqual(projects);
  });

  it("keeps the stored entry far below the 2 MB limit and leaves headroom for growth", async () => {
    const projects = bigProjectList();
    getLiveProjectsMock.mockResolvedValue(projects);
    const { encodeLiveProjects } = await import("@/lib/data/projectSubpageCache");
    const encoded = encodeLiveProjects(projects);
    expect(jsonBytes(encoded)).toBeLessThan(DATA_CACHE_LIMIT_BYTES / 10);
  });

  it("round-trips every project field losslessly (only undefined-valued fields become absent)", async () => {
    const withUndefined = liveProject({ id: "x", slug: "x" }) as LiveProject & { optional?: undefined };
    withUndefined.optional = undefined;
    const { encodeLiveProjects, decodeLiveProjects } = await import("@/lib/data/projectSubpageCache");
    const decoded = decodeLiveProjects(encodeLiveProjects([withUndefined, ...bigProjectList(3)]));
    expect(decoded).toEqual([withUndefined, ...bigProjectList(3)]);
    expect("optional" in decoded[0]!).toBe(false);
  });

  it("keeps the existing 300s revalidation window and project-subpages tag", async () => {
    getLiveProjectsMock.mockResolvedValue(bigProjectList(2));
    const { getCachedLiveProjects } = await import("@/lib/data/projectSubpageCache");
    await getCachedLiveProjects();
    expect(cacheState.lastOptions).toEqual({ revalidate: 300, tags: ["project-subpages"] });
  });

  it("falls back to a fresh build when the cached payload is corrupt, instead of failing the page", async () => {
    const projects = bigProjectList(3);
    getLiveProjectsMock.mockResolvedValue(projects);
    const { getCachedLiveProjects } = await import("@/lib/data/projectSubpageCache");
    await getCachedLiveProjects();
    const [key] = [...cacheState.store.keys()];
    cacheState.store.set(key!, JSON.stringify("this-is-not-gzip-base64"));
    getLiveProjectsMock.mockClear();

    await expect(getCachedLiveProjects()).resolves.toEqual(projects);
    expect(getLiveProjectsMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to a fresh build when the Data Cache itself is unavailable", async () => {
    const projects = bigProjectList(3);
    getLiveProjectsMock.mockResolvedValue(projects);
    cacheState.available = false;
    const { getCachedLiveProjects } = await import("@/lib/data/projectSubpageCache");
    await expect(getCachedLiveProjects()).resolves.toEqual(projects);
  });
});

describe("collection routes read the shared cache, not a per-request rebuild", () => {
  it("N requests cause one project-list build instead of N (provider-call reduction)", async () => {
    getLiveProjectsMock.mockResolvedValue(bigProjectList(30));
    const REQUESTS = 11; // one visit to each of the 11 collection routes
    const { loadCollectionRouteData } = await import("@/components/projects/renderProjectsCollectionRoute");

    for (let i = 0; i < REQUESTS; i += 1) await loadCollectionRouteData();

    expect(getLiveProjectsMock).toHaveBeenCalledTimes(1); // before this change: REQUESTS
  });

  it("filters, sorting and pagination still apply per request to the same cached data", async () => {
    getLiveProjectsMock.mockResolvedValue(bigProjectList(60));
    const { loadCollectionRouteData } = await import("@/components/projects/renderProjectsCollectionRoute");
    const data = await loadCollectionRouteData();
    const run = (rawSearchParams: Record<string, string>) =>
      buildDirectoryPipeline({ rawSearchParams, projects: data.projects, collections: data.collections, leaderboards: data.leaderboards, smartViewLists: data.smartViewLists });

    const page1 = run({ sort: "name:asc" });
    const page2 = run({ sort: "name:asc", page: "2" });
    const searched = run({ search: "Project 42" });

    expect(page1.directoryPage.items.length).toBe(DIRECTORY_PAGE_SIZE);
    expect(page2.directoryPage.items.map((p) => p.id)).not.toEqual(page1.directoryPage.items.map((p) => p.id));
    expect(page2.directoryPage.page).toBe(2);
    expect(searched.directoryPage.items.map((p) => p.id)).toEqual(["project-42"]);
    expect(getLiveProjectsMock).toHaveBeenCalledTimes(1);
  });
});
