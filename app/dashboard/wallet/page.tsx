import type { Metadata } from "next";

import { getBaseEcosystemMarkets } from "@/lib/providers/coingecko/service";
import { MyRadarNav } from "@/components/wallet/MyRadarNav";
import { MyRadarWalletHeader } from "@/components/wallet/MyRadarWalletHeader";
import { WalletPrimarySection } from "@/components/wallet/WalletPrimarySection";
import { findRegistryTokenAddressByCoingeckoId } from "@/lib/tokens/registryMatch";

export const metadata: Metadata = {
  title: "Wallet",
  description: "Your real, on-chain holdings on Base — balances, USD value, and allocation.",
};

/**
 * My Radar IA simplification (Phase 1) — this route is now the primary
 * "What do I have?" screen only: connected wallet, total value, holdings
 * list, refresh, CSV export, loading/partial/error states
 * (`WalletHoldingsCard`, holdings architecture untouched). Everything this
 * route used to also render — Portfolio Health/Risk/Allocation/
 * Opportunities/Recommendations, Automation, Analytics, History, AI Chat —
 * moved to `/dashboard/wallet/insights`, including the server-side
 * `getLiveProjects()`/`getRawWhaleEvents()` fetch those sections needed
 * (neither is required for the holdings card itself) — this route no
 * longer makes either call, a direct, measured reduction in what the
 * primary Wallet screen loads (audit §10/§E).
 *
 * Wallet hierarchy refinement — the one new server-side call this route
 * makes: `getBaseEcosystemMarkets()`, the real, already-live CoinGecko
 * Base-ecosystem source `lib/intelligence/sources.ts` already uses for
 * registry projects — reused, not duplicated, to power "Other Available
 * Tokens" below Your Holdings. A failed fetch degrades to an honest
 * "unavailable" state (`AvailableTokensSection`'s own `unavailable` prop),
 * never an empty list presented as "no tokens exist."
 */
export default async function WalletPage() {
  const marketsResult = await getBaseEcosystemMarkets();
  // The registry's contract (when it lists one) lets held-token exclusion use the contract address for popular entries too.
  const popularTokens = (marketsResult.ok ? marketsResult.data : []).map((token) => ({
    id: token.id,
    symbol: token.symbol,
    name: token.name,
    imageUrl: token.imageUrl,
    priceUsd: token.priceUsd,
    changePct24h: token.changePct24h,
    address: findRegistryTokenAddressByCoingeckoId(token.id),
  }));

  return (
    <div className="flex flex-col gap-6">
      <MyRadarWalletHeader />
      <MyRadarNav />
      <WalletPrimarySection tokens={popularTokens} unavailable={!marketsResult.ok} />
    </div>
  );
}
