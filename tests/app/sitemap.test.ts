import { describe, expect, it } from "vitest";

import sitemap from "@/app/sitemap";
import { PROJECTS_VIEW_META } from "@/components/projects/viewMeta";
import { getProjects } from "@/data/projects/helpers";

describe("sitemap change frequencies", () => {
  const entries = sitemap();

  it("never advertises an hourly refresh", () => {
    expect(entries.filter((e) => e.changeFrequency === "hourly")).toEqual([]);
  });

  it("lists the project index and every collection view as daily", () => {
    const daily = entries.filter((e) => e.changeFrequency === "daily").map((e) => e.url);
    for (const meta of Object.values(PROJECTS_VIEW_META)) {
      expect(daily.some((url) => url.endsWith(`/dashboard/projects/${meta.slug}`))).toBe(true);
    }
    expect(daily.some((url) => url.endsWith("/dashboard/projects"))).toBe(true);
  });

  it("lists every registry project profile as weekly, and still lists all of them", () => {
    const profiles = getProjects().map((p) => `/dashboard/projects/${p.slug}`);
    for (const path of profiles) {
      const entry = entries.find((e) => e.url.endsWith(path));
      expect(entry?.changeFrequency).toBe("weekly");
    }
  });
});
