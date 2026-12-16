"use client";

import { usePortfolio } from "@/lib/hooks/usePortfolio";
import { useWallet } from "@/lib/hooks/useWallet";
import { WalletHoldingsCard } from "@/components/wallet/WalletHoldingsCard";
import { AvailableTokensSection, type AvailableToken } from "@/components/wallet/AvailableTokensSection";

type WalletPrimarySectionProps = {
  tokens: AvailableToken[];
  unavailable: boolean;
};

/**
 * My Radar Wallet — total-value single-source-of-truth fix. The ONE call
 * site, on the whole primary Wallet screen, for `useWallet()`/
 * `usePortfolio()`. Passes the resulting snapshot down as props to both
 * `WalletHoldingsCard` (Total Asset Value, Native Asset, Your Holdings) and
 * `AvailableTokensSection` (Other Base Tokens' held-symbol exclusion) —
 * neither component calls either hook itself anymore.
 *
 * This replaces a prior design where `WalletHoldingsCard` and
 * `AvailableTokensSection` each called `usePortfolio()` independently: two
 * separate hook instances, each with its own mount effect and its own
 * `loading`/`partial`/`assets` snapshot, genuinely able to disagree at a
 * given render (one instance could still be on its initial empty
 * `assets: []` while the other had already resolved real holdings) even
 * though both were reading the same underlying wallet. A single call site
 * makes that class of bug structurally impossible, rather than relying on
 * the provider-layer cache's in-flight de-dupe to usually paper over it.
 */
export function WalletPrimarySection({ tokens, unavailable }: WalletPrimarySectionProps) {
  const { isConnected, isSupportedNetwork } = useWallet();
  const portfolio = usePortfolio();

  return (
    <>
      <WalletHoldingsCard isConnected={isConnected} isSupportedNetwork={isSupportedNetwork} {...portfolio} />
      <AvailableTokensSection
        tokens={tokens}
        unavailable={unavailable}
        heldSymbols={portfolio.assets.map((asset) => asset.symbol)}
        heldTokens={portfolio.assets.flatMap((asset) => (asset.address ? [{ address: asset.address, symbol: asset.symbol, name: asset.name }] : []))}
        isConnected={isConnected}
      />
    </>
  );
}
