import { Minus, TrendingDown, TrendingUp } from "lucide-react";

import { cn } from "@/lib/utils";
import { formatPercent } from "@/lib/data/format";

/**
 * My Radar Wallet hierarchy refinement — shared between `WalletHoldingsCard`
 * (Your Holdings grid), `NativeAssetCard` (the dedicated ETH section), and
 * `AvailableTokensSection` (discoverable Base tokens), so the USD format and
 * the 24h change badge render identically everywhere instead of three
 * near-duplicate copies.
 */
export const USD_FORMAT = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });

/**
 * Real, already-fetched 24h PRICE change only — never a fabricated figure.
 * Returns `null` (renders nothing) whenever the value is `null`/`undefined`:
 * an asset genuinely AT 0.0% change (a real, known number) still shows the
 * flat dash; an asset with NO change data at all shows nothing, never a
 * fake "— 0.0%".
 */
export function PriceChangeBadge({ pct }: { pct: number | null | undefined }) {
  if (pct === null || pct === undefined) return null;
  const isFlat = pct === 0;
  const isUp = pct > 0;
  const Icon = isFlat ? Minus : isUp ? TrendingUp : TrendingDown;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-xs font-medium",
        isFlat ? "text-radar-light-muted dark:text-radar-muted" : isUp ? "text-radar-success" : "text-radar-danger"
      )}
      title="24h price change"
    >
      <Icon className="size-3" aria-hidden="true" />
      <span>{formatPercent(pct)}</span>
      <span className="font-normal text-radar-light-muted dark:text-radar-muted">24h</span>
    </span>
  );
}
