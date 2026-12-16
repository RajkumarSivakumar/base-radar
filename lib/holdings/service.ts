/**
 * V3-WALLET-002 — the one orchestrator every caller (the `"use server"`
 * action, and nothing else) goes through: discover → price → normalize →
 * resolve logos, with an honest early exit for the one real chain gap this
 * feature has.
 */

import { discoverHoldings } from "@/lib/holdings/discovery";
import { priceHoldings } from "@/lib/holdings/pricing";
import { normalizeHoldings } from "@/lib/holdings/normalize";
import { invalidateHoldingsCache } from "@/lib/holdings/cache";
import { isHoldingsSupportedChain } from "@/lib/holdings/chains";
import { resolveTokenLogo } from "@/lib/branding/resolveTokenLogo";
import type { Holdings } from "@/lib/holdings/types";

/**
 * My Radar primary-screen polish — `normalizeHoldings` hardcodes
 * `logo: null` for native ETH (it has no Blockscout `icon_url`, not being a
 * token at all) and, for ERC-20s, only ever carries Blockscout's own raw
 * `icon_url` through — never the app's existing, centralized Token Logo
 * System (`lib/branding/resolveTokenLogo.ts`, already used by the Pools
 * Explorer/Project Profile pages) that this exact problem already has a
 * real, static, zero-network answer for (`tokenRegistry.ts`'s
 * `KNOWN_TOKEN_LOGOS` has real entries for ETH, USDC, WETH, and more).
 * Reused here — not duplicated — as a small enrichment step after
 * normalization: each asset's `logo` becomes `resolveTokenLogo(...)`'s
 * result when it finds one, falling back to whatever `normalizeHoldings`
 * already set (Blockscout's own icon, if any) otherwise — this can only
 * ever gain a real logo, never lose one `normalizeHoldings` already had.
 */
async function withResolvedLogos(holdings: Holdings): Promise<Holdings> {
  const assets = await Promise.all(
    holdings.assets.map(async (asset) => {
      const resolved = await resolveTokenLogo({ symbol: asset.symbol, address: asset.address });
      return resolved ? { ...asset, logo: resolved } : asset;
    })
  );
  return { ...holdings, assets };
}

export async function getHoldings(address: string, chainId: number): Promise<Holdings> {
  if (!isHoldingsSupportedChain(chainId)) {
    return {
      address,
      chainId,
      assets: [],
      totalUsdValue: 0,
      fetchedAt: new Date().toISOString(),
      partial: true,
    };
  }

  const discovery = await discoverHoldings(address);
  const pricing = await priceHoldings(discovery.tokens, discovery.nativeEthBalance !== null);

  const normalized = normalizeHoldings(
    address,
    chainId,
    "base",
    discovery.nativeEthBalance,
    pricing.nativeEthUsdPrice,
    pricing.tokens,
    discovery.partial,
    pricing.nativeEthChangePct24h
  );

  return withResolvedLogos(normalized);
}

export async function refreshHoldings(address: string, chainId: number): Promise<Holdings> {
  invalidateHoldingsCache(address);
  return getHoldings(address, chainId);
}
