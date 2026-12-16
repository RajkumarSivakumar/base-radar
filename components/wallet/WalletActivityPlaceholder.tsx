"use client";

import { History } from "lucide-react";

import { cn } from "@/lib/utils";
import { GLASS_CARD_SURFACE } from "@/components/ui/glassStyles";
import { EmptyState } from "@/components/ui/EmptyState";

/**
 * My Radar IA simplification (Phase 1) — Activity navigation/section
 * structure only, per the Product Owner's explicit scope. The audit (§5)
 * found that real on-chain wallet activity (transfers, swaps, approvals,
 * contract interactions, tx hashes) is NOT implemented anywhere today —
 * what exists under "History" is local, browser-stored PORTFOLIO VALUE
 * snapshots (`lib/wallet-history/`), not blockchain transaction data. That
 * existing history stays exactly where it is, under Insights
 * (`HistoricalPortfolioSection`, unchanged) — it is deliberately NOT
 * relabeled or reused here as "blockchain activity," which would
 * misrepresent what it actually is. This tab shows an honest "coming next"
 * state until WR-3 (real Blockscout-sourced wallet activity) is built.
 */
export function WalletActivityPlaceholder() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-radar-light-text dark:text-radar-white">Activity</h1>
        <p className="text-sm text-radar-light-muted dark:text-radar-muted">Recent transfers, swaps, and on-chain activity for your wallet.</p>
      </div>

      <div className={cn("flex flex-col gap-5 p-6", GLASS_CARD_SURFACE)}>
        <EmptyState
          icon={History}
          title="Wallet activity is coming next"
          description="Base Radar will soon show your real on-chain transfers, swaps, and approvals on Base, with timestamps and transaction details. This isn't built yet — your portfolio's value-over-time history is available now under Insights."
          className="py-12"
        />
      </div>
    </div>
  );
}
