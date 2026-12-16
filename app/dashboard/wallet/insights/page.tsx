import type { Metadata } from "next";

import { getRawWhaleEvents } from "@/lib/data/aggregate";
import { getLiveProjects } from "@/lib/projects/service";
import { evaluateServerCollections } from "@/lib/smart-collections/aggregate";
import { MyRadarNav } from "@/components/wallet/MyRadarNav";
import { MyRadarWalletHeader } from "@/components/wallet/MyRadarWalletHeader";
import { WalletInsightsContent } from "@/components/wallet/WalletInsightsContent";

export const metadata: Metadata = {
  title: "Wallet Insights",
  description: "Portfolio health, risk, allocation, analytics, history, and AI intelligence for your connected wallet.",
};

/**
 * My Radar IA simplification (Phase 1) — the new home for every advanced
 * wallet capability that used to render directly on `/dashboard/wallet`
 * (moved via `WalletInsightsContent`, same components, same logic, zero
 * rewrite). The `getLiveProjects()`/`getRawWhaleEvents()` server fetch
 * `/dashboard/wallet/page.tsx` used to make unconditionally (needed only by
 * `HeldProjectsIntelligenceSection`/`usePortfolioMonitoring` here) moved
 * with it — the primary Wallet screen no longer pays for it. Next's own
 * per-route code splitting means this route's JS (8 intelligence/analytics
 * hooks, 9 section-group files, 25+ components — audit §10) is only ever
 * fetched when a user actually navigates here, not on the primary screen.
 */
export default async function WalletInsightsPage() {
  const [liveProjects, whaleEvents] = await Promise.all([getLiveProjects(), getRawWhaleEvents()]);
  const serverCollections = evaluateServerCollections(liveProjects, whaleEvents, new Date().toISOString());

  return (
    <div className="flex flex-col gap-6">
      <MyRadarWalletHeader />
      <MyRadarNav />
      <WalletInsightsContent liveProjects={liveProjects} whaleEvents={whaleEvents} serverCollections={serverCollections} />
    </div>
  );
}
