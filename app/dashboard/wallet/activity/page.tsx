import type { Metadata } from "next";

import { MyRadarNav } from "@/components/wallet/MyRadarNav";
import { MyRadarWalletHeader } from "@/components/wallet/MyRadarWalletHeader";
import { WalletActivityPlaceholder } from "@/components/wallet/WalletActivityPlaceholder";

export const metadata: Metadata = {
  title: "Activity",
  description: "Recent transfers, swaps, and on-chain activity for your wallet.",
};

/**
 * My Radar IA simplification (Phase 1) — navigation/section structure
 * only. Real on-chain wallet activity is not implemented in this phase
 * (WR-3, audit §5/§18) — see `WalletActivityPlaceholder`'s own doc comment
 * for why the existing local portfolio-value history is deliberately NOT
 * reused/relabeled here.
 */
export default function WalletActivityPage() {
  return (
    <div className="flex flex-col gap-6">
      <MyRadarWalletHeader />
      <MyRadarNav />
      <WalletActivityPlaceholder />
    </div>
  );
}
