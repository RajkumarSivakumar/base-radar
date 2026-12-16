"use client";

import { Wallet } from "lucide-react";

import { cn } from "@/lib/utils";
import { useWallet } from "@/lib/hooks/useWallet";
import { CHAIN_BRANDING } from "@/lib/branding/chains";
import { CopyButton } from "@/components/ui/CopyButton";
import { WalletButton } from "@/components/wallet/WalletButton";
import { GLASS_CARD_SURFACE } from "@/components/ui/glassStyles";

/**
 * My Radar header refinement — the wallet identity/control area, moved
 * above the local `MyRadarNav` tabs so connection state is immediately
 * obvious and persistent across all four My Radar surfaces (Wallet/Swap/
 * Activity/Insights), per the Product Owner's explicit layout decision.
 *
 * Reuses only existing primitives — `useWallet()` (the same hook
 * `WalletHoldingsCard`/`WalletButton` already use), `CopyButton` (the same
 * component used for contract addresses elsewhere), `WalletButton` itself
 * for the disconnected/connect case (no new connect mechanism), and
 * `useWallet().disconnect` (wagmi's own `useDisconnect().mutate`, already
 * wired — no new disconnect implementation). `CHAIN_BRANDING.base.explorerUrl`
 * ("https://basescan.org", already used elsewhere for Base explorer links)
 * powers the optional "View on BaseScan" link — no new URL abstraction.
 *
 * Disconnected state deliberately shows no address/network — only a
 * compact "Not connected" status plus the real `<WalletButton>` trigger,
 * so there is never stale wallet identity on screen, and disconnecting
 * immediately collapses this header back to that same state (it reads
 * live from `useWallet()`, not local/cached state).
 */
export function MyRadarWalletHeader() {
  const { isConnected, isSupportedNetwork, address, ensName, chain, disconnect } = useWallet();
  const explorerUrl = CHAIN_BRANDING.base?.explorerUrl;

  if (!isConnected || !address) {
    return (
      <div className={cn("flex flex-wrap items-center justify-between gap-3 px-4 py-3", GLASS_CARD_SURFACE)}>
        <div className="flex items-center gap-2 text-sm text-radar-light-muted dark:text-radar-muted">
          <span className="size-2 shrink-0 rounded-full bg-radar-light-muted/50 dark:bg-radar-muted/40" aria-hidden="true" />
          Not connected
        </div>
        <WalletButton />
      </div>
    );
  }

  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-3 px-4 py-3", GLASS_CARD_SURFACE)}>
      <div className="flex min-w-0 flex-wrap items-center gap-2.5">
        <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-radar-success">
          <span className="size-2 shrink-0 rounded-full bg-radar-success" aria-hidden="true" />
          Connected
        </span>
        {ensName && <span className="shrink-0 text-sm font-medium text-radar-light-text dark:text-radar-white">{ensName}</span>}
        <span className="min-w-0 truncate font-mono text-xs text-radar-light-muted dark:text-radar-muted" title={address}>
          {address}
        </span>
        <CopyButton value={address} label="wallet address" />
        {explorerUrl && (
          <a
            href={`${explorerUrl}/address/${address}`}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 text-xs font-medium text-radar-light-muted underline-offset-2 outline-none transition-colors hover:text-radar-light-text hover:underline focus-visible:text-radar-light-text focus-visible:underline dark:text-radar-muted dark:hover:text-radar-white"
          >
            View on BaseScan
          </a>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span
          className={cn(
            "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
            isSupportedNetwork
              ? "border-radar-primary/25 text-radar-primary dark:border-radar-accent/25 dark:text-radar-accent"
              : "border-radar-warning/30 text-radar-warning"
          )}
        >
          <span className={cn("size-1.5 shrink-0 rounded-full", isSupportedNetwork ? "bg-radar-primary dark:bg-radar-accent" : "bg-radar-warning")} aria-hidden="true" />
          {isSupportedNetwork ? (chain?.name ?? "Base") : "Unsupported network"}
        </span>
        <button
          type="button"
          onClick={() => disconnect()}
          className="flex items-center gap-1.5 rounded-lg border border-radar-light-border px-3 py-1.5 text-xs font-medium text-radar-light-text outline-none transition-colors hover:bg-radar-light-surface focus-visible:ring-2 focus-visible:ring-radar-primary/50 dark:border-white/10 dark:text-radar-white dark:hover:bg-white/5"
        >
          <Wallet className="size-3.5 shrink-0" aria-hidden="true" />
          Disconnect
        </button>
      </div>
    </div>
  );
}
