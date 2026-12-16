import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { MyRadarNav } from "@/components/wallet/MyRadarNav";

let mockPathname = "/dashboard/wallet";
vi.mock("next/navigation", () => ({ usePathname: () => mockPathname }));

/**
 * My Radar IA simplification (Phase 1) — `MyRadarNav` is the real
 * navigation between the four My Radar surfaces (Wallet/Swap/Activity/
 * Insights), matching `AdminNav.test.tsx`'s own established test shape for
 * this exact pattern (mocked `usePathname`, real `<Link>` hrefs, active-
 * state assertion via class presence).
 */
describe("MyRadarNav", () => {
  it("renders all four real links, in order, to their real routes", () => {
    mockPathname = "/dashboard/wallet";
    render(<MyRadarNav />);
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["Wallet", "Swap", "Activity", "Insights"]);
    expect(screen.getByRole("link", { name: "Wallet" })).toHaveAttribute("href", "/dashboard/wallet");
    expect(screen.getByRole("link", { name: "Swap" })).toHaveAttribute("href", "/dashboard/wallet/swap");
    expect(screen.getByRole("link", { name: "Activity" })).toHaveAttribute("href", "/dashboard/wallet/activity");
    expect(screen.getByRole("link", { name: "Insights" })).toHaveAttribute("href", "/dashboard/wallet/insights");
  });

  it("marks Wallet active on /dashboard/wallet", () => {
    mockPathname = "/dashboard/wallet";
    render(<MyRadarNav />);
    expect(screen.getByRole("link", { name: "Wallet" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Swap" })).not.toHaveAttribute("aria-current");
  });

  it("marks Swap active on /dashboard/wallet/swap", () => {
    mockPathname = "/dashboard/wallet/swap";
    render(<MyRadarNav />);
    expect(screen.getByRole("link", { name: "Swap" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Wallet" })).not.toHaveAttribute("aria-current");
  });

  it("marks Activity active on /dashboard/wallet/activity", () => {
    mockPathname = "/dashboard/wallet/activity";
    render(<MyRadarNav />);
    expect(screen.getByRole("link", { name: "Activity" })).toHaveAttribute("aria-current", "page");
  });

  it("marks Insights active on /dashboard/wallet/insights", () => {
    mockPathname = "/dashboard/wallet/insights";
    render(<MyRadarNav />);
    expect(screen.getByRole("link", { name: "Insights" })).toHaveAttribute("aria-current", "page");
  });
});
