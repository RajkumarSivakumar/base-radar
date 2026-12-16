import type { Metadata } from "next";

import { MyRadarNav } from "@/components/wallet/MyRadarNav";
import { MyRadarWalletHeader } from "@/components/wallet/MyRadarWalletHeader";
import { WalletSwapPlaceholder } from "@/components/wallet/WalletSwapPlaceholder";

export const metadata: Metadata = {
  title: "Swap",
  description: "Find the best route to swap your Base holdings.",
};

/**
 * My Radar IA simplification (Phase 1) — navigation/section structure
 * only. No swap functionality is implemented in this phase (WR-4, audit
 * §6/§18) — see `WalletSwapPlaceholder`'s own doc comment.
 */
export default function WalletSwapPage() {
  return (
    <div className="flex flex-col gap-6">
      <MyRadarWalletHeader />
      <MyRadarNav />
      <WalletSwapPlaceholder />
    </div>
  );
}
