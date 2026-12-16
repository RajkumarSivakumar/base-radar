"use client";

import { AlertTriangle, Download, RefreshCcw, Wallet } from "lucide-react";

import { cn, downloadTextFile } from "@/lib/utils";
import { buildHoldingsCsv, buildHoldingsCsvFilename } from "@/lib/holdings/csv";
import { TokenLogo } from "@/components/branding/TokenLogo";
import { WalletButton } from "@/components/wallet/WalletButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { RelativeTime } from "@/components/shared/RelativeTime";
import { GLASS_CARD_SURFACE } from "@/components/ui/glassStyles";
import { NativeAssetCard } from "@/components/wallet/NativeAssetCard";
import { PriceChangeBadge, USD_FORMAT } from "@/components/wallet/holdingsFormatting";
import type { HoldingAsset } from "@/lib/holdings/types";
import type { UsePortfolioResult } from "@/lib/hooks/usePortfolio";

const SECTION_LABEL = "text-xs font-medium text-radar-light-muted uppercase tracking-wide dark:text-radar-muted";
const SECONDARY_BUTTON =
  "flex items-center gap-1.5 rounded-lg border border-radar-light-border px-3 py-1.5 text-xs font-medium text-radar-light-text outline-none transition-colors hover:bg-radar-light-surface focus-visible:ring-2 focus-visible:ring-radar-primary/50 dark:border-white/10 dark:text-radar-white dark:hover:bg-white/5";

/**
 * One owned ERC-20. Shows BALANCE (what the wallet holds), PORTFOLIO VALUE
 * (balance × price) and ALLOCATION as three distinct facts — never a
 * market price presented as a balance. Price/24h change appear only when
 * real data exists (`priceChangePct24h` is `null` for every ERC-20 today:
 * neither ERC-20 price source returns a 24h change).
 */
function HoldingCard({ asset }: { asset: HoldingAsset }) {
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-radar-light-border bg-radar-light-surface/50 p-4 dark:border-white/10 dark:bg-white/[0.02]">
      <div className="flex items-center gap-3">
        <TokenLogo logoUrl={asset.logo} symbol={asset.symbol} size={36} />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-semibold text-radar-light-text dark:text-radar-white">{asset.symbol}</span>
          <span className="truncate text-xs text-radar-light-muted dark:text-radar-muted">
            {asset.formattedBalance} {asset.symbol}
          </span>
        </div>
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="flex flex-col">
          <span className="text-lg font-semibold text-radar-light-text dark:text-radar-white">
            {asset.usdValue !== null ? USD_FORMAT.format(asset.usdValue) : "Price unavailable"}
          </span>
          <PriceChangeBadge pct={asset.priceChangePct24h} />
        </div>
        {asset.allocationPct !== null && (
          <span className="text-sm text-radar-light-muted dark:text-radar-muted" title="Share of total asset value">
            {asset.allocationPct.toFixed(1)}%
          </span>
        )}
      </div>
    </li>
  );
}

export type WalletHoldingsCardProps = Pick<
  UsePortfolioResult,
  "assets" | "totalValue" | "loading" | "refreshing" | "error" | "chainSupported" | "partial" | "lastUpdated" | "refresh"
> & {
  isConnected: boolean;
  isSupportedNetwork: boolean;
};

/**
 * Wallet V2 UX — the primary Wallet screen's portfolio summary, native
 * asset, and owned-holdings sections. Presentational only: all data comes
 * in as props from `WalletPrimarySection`, the single `usePortfolio()` call
 * site (this component never calls `useWallet()`/`usePortfolio()`).
 *
 * Total Asset Value is `Holdings.totalUsdValue` — the one source of truth,
 * never recomputed here. No portfolio-level 24h change is shown: only
 * native ETH has a real 24h figure in this pipeline, so any portfolio
 * percentage would be fabricated.
 *
 * The success state renders as open sections (no wrapping card); empty/
 * loading/error states keep the single glass container.
 */
export function WalletHoldingsCard({
  isConnected,
  isSupportedNetwork,
  assets,
  totalValue,
  loading,
  refreshing,
  error,
  chainSupported,
  partial,
  lastUpdated,
  refresh,
}: WalletHoldingsCardProps) {
  const nativeAsset = assets.find((asset) => asset.tokenType === "native") ?? null;
  const erc20Assets = assets.filter((asset) => asset.tokenType === "erc20");

  const stateBranch = !isConnected ? (
    <EmptyState
      icon={Wallet}
      title="No wallet connected"
      description="Connect your wallet to see your real ETH and token balances, USD value, and allocation on Base."
      action={<WalletButton />}
      className="py-12"
    />
  ) : !isSupportedNetwork ? (
    <EmptyState icon={AlertTriangle} title="Unsupported network" description="Switch your wallet to Base Mainnet or Base Sepolia to continue." className="py-12" />
  ) : !chainSupported ? (
    <EmptyState
      icon={AlertTriangle}
      title="Base Sepolia not yet supported"
      description="Holdings discovery currently only supports Base Mainnet — switch your wallet to Base to see your real holdings."
      className="py-12"
    />
  ) : loading ? (
    <div className="flex flex-col gap-2" role="status" aria-label="Loading your holdings">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-xl bg-radar-light-surface dark:bg-white/5" />
      ))}
    </div>
  ) : error ? (
    <EmptyState
      icon={AlertTriangle}
      title="Couldn't load your holdings"
      description={error}
      className="py-12"
      action={
        <button
          type="button"
          onClick={refresh}
          className="rounded-lg bg-radar-primary px-4 py-2 text-sm font-medium text-white outline-none transition-colors hover:bg-radar-primary/90 focus-visible:ring-2 focus-visible:ring-radar-primary/50"
        >
          Try again
        </button>
      }
    />
  ) : assets.length === 0 ? (
    <EmptyState icon={Wallet} title="No holdings found" description="This wallet has no ETH or tokens on Base yet." className="py-12" />
  ) : null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-radar-light-text dark:text-radar-white">Wallet</h1>
        <p className="text-sm text-radar-light-muted dark:text-radar-muted">Your real, on-chain holdings on Base</p>
      </div>

      {stateBranch ? (
        <div className={cn("flex flex-col gap-5 p-6", GLASS_CARD_SURFACE)}>{stateBranch}</div>
      ) : (
        <>
          <section aria-label="Total asset value" className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className={SECTION_LABEL}>Total Asset Value</p>
              <p className="text-4xl font-semibold tracking-tight text-radar-light-text dark:text-radar-white">{USD_FORMAT.format(totalValue)}</p>
              {lastUpdated && (
                <p className="mt-1 text-xs text-radar-light-muted dark:text-radar-muted">
                  Updated <RelativeTime iso={lastUpdated} />
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={refresh}
                disabled={refreshing}
                aria-label={refreshing ? "Refreshing…" : "Refresh holdings"}
                className={cn(SECONDARY_BUTTON, refreshing && "cursor-not-allowed opacity-70")}
              >
                <RefreshCcw className={cn("size-3.5 shrink-0", refreshing && "animate-spin motion-reduce:animate-none")} aria-hidden="true" />
                {refreshing ? "Refreshing…" : "Refresh"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const generatedAt = new Date().toISOString();
                  downloadTextFile(buildHoldingsCsvFilename(generatedAt), buildHoldingsCsv(assets, generatedAt), "text/csv");
                }}
                className={SECONDARY_BUTTON}
              >
                <Download className="size-3.5 shrink-0" aria-hidden="true" />
                Export
              </button>
            </div>
          </section>

          {/* This banner means balance DISCOVERY was incomplete (a real
              data-source failure), never just a missing price; never
              suppressed, never shown when the underlying fetch succeeded. */}
          {partial && (
            <div role="alert" className="flex items-center gap-2 rounded-lg border border-radar-warning/30 bg-radar-warning/5 px-3 py-2 text-xs text-radar-warning">
              <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
              Some data couldn&apos;t be loaded — your holdings list or prices may be incomplete.
            </div>
          )}

          <section aria-label="Native asset" className="flex flex-col gap-3">
            <h2 className={SECTION_LABEL}>Native Asset</h2>
            <NativeAssetCard asset={nativeAsset} />
          </section>

          <section aria-label="Your holdings" className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className={SECTION_LABEL}>Your Holdings</h2>
              <span className="text-xs text-radar-light-muted dark:text-radar-muted">
                {erc20Assets.length} {erc20Assets.length === 1 ? "asset" : "assets"}
              </span>
            </div>
            {erc20Assets.length === 0 ? (
              <p className="text-sm text-radar-light-muted dark:text-radar-muted">No ERC-20 tokens held on Base yet.</p>
            ) : (
              // 1 column on mobile, 2 on tablet, 3 on wide screens; fixed-size
              // cards never stretch a single token across the whole width.
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {erc20Assets.map((asset) => (
                  <HoldingCard key={asset.address} asset={asset} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
