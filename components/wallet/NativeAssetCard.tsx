"use client";

import { cn } from "@/lib/utils";
import { TokenLogo } from "@/components/branding/TokenLogo";
import { GLASS_CARD_SURFACE } from "@/components/ui/glassStyles";
import { PriceChangeBadge, USD_FORMAT } from "@/components/wallet/holdingsFormatting";
import type { HoldingAsset } from "@/lib/holdings/types";

/**
 * My Radar Wallet hierarchy refinement — the native chain asset (ETH on
 * Base) gets its own highlighted section, never rendered as an ordinary
 * `HoldingCard` in the "Your Holdings" grid. Every value here is the exact
 * `HoldingAsset` `normalizeHoldings()` already produced for `tokenType ===
 * "native"` — no new fetch, no fabricated figures.
 *
 * `asset` is `null` when the connected wallet genuinely has a zero ETH
 * balance (`normalizeHoldings()` only emits a native-ETH asset for a
 * nonzero balance, the same "don't render a zero-value holding" rule
 * already applied to ERC-20s) — shown as a real "0 ETH" state, never
 * hidden, since the native asset must always stay visible per the Product
 * Owner's requirement.
 *
 * "Available for gas & transactions" is presentation copy only — this card
 * never computes its own total. `asset.usdValue` is the exact figure
 * `normalizeHoldings()` already folded into `Holdings.totalUsdValue`
 * (`WalletHoldingsCard`'s "Total Asset Value", the one real source of
 * truth), so ETH's value is represented here, never summed a second time.
 */
export function NativeAssetCard({ asset }: { asset: HoldingAsset | null }) {
  if (!asset) {
    return (
      <div className={cn("flex items-center gap-3 p-4", GLASS_CARD_SURFACE)}>
        <TokenLogo symbol="ETH" size={40} />
        <div className="min-w-0">
          <p className="text-sm font-medium text-radar-light-text dark:text-radar-white">Ethereum</p>
          <p className="text-xs text-radar-light-muted dark:text-radar-muted">0 ETH</p>
          <p className="mt-0.5 text-xs text-radar-light-muted dark:text-radar-muted">Available for gas &amp; transactions</p>
        </div>
      </div>
    );
  }

  const hasChangeData = asset.priceChangePct24h !== null && asset.priceChangePct24h !== undefined;

  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-4 p-4", GLASS_CARD_SURFACE)}>
      <div className="flex min-w-0 items-center gap-3">
        <TokenLogo logoUrl={asset.logo} symbol={asset.symbol} size={40} />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-radar-light-text dark:text-radar-white">{asset.name}</span>
            <span className="text-xs font-medium text-radar-light-muted uppercase tracking-wide dark:text-radar-muted">{asset.symbol}</span>
          </div>
          <p className="truncate text-xs text-radar-light-muted dark:text-radar-muted">
            {asset.formattedBalance} {asset.symbol}
          </p>
          <p className="mt-0.5 text-xs text-radar-light-muted dark:text-radar-muted">Available for gas &amp; transactions</p>
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-lg font-semibold text-radar-light-text dark:text-radar-white">
          {asset.usdValue !== null ? USD_FORMAT.format(asset.usdValue) : "Price unavailable"}
        </span>
        <div className="flex items-center gap-2">
          {asset.usdPrice !== null && (
            <span className="text-xs text-radar-light-muted dark:text-radar-muted">{USD_FORMAT.format(asset.usdPrice)} / ETH</span>
          )}
          {hasChangeData ? (
            <PriceChangeBadge pct={asset.priceChangePct24h} />
          ) : (
            <span className="text-xs text-radar-light-muted dark:text-radar-muted">Trend unavailable</span>
          )}
        </div>
      </div>
    </div>
  );
}
