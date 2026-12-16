/** Raw DexScreener responses → domain models. Pure functions, no I/O. */

import type { RawDexScreenerPair } from "@/lib/providers/dexscreener/client";

export type Pair = {
  chainId: string;
  dexId: string;
  baseToken: { address: string; name: string; symbol: string };
  /** PR-084 — the pool's quote-side token symbol, e.g. `"USDC"`; `null` when DexScreener didn't return one for this pair. */
  quoteTokenSymbol: string | null;
  /** Token Logo System — the quote token's own on-chain contract address, present on the raw response alongside its symbol but previously discarded here. Distinct from `baseToken.address`; `null` when DexScreener didn't return a quote token for this pair. Powers address-first token logo resolution — the most collision-safe way to look up a token's real logo. */
  quoteTokenAddress: string | null;
  /** PR-084.01 — the pool's own on-chain contract address; `null` when DexScreener didn't return one for this pair. */
  pairAddress: string | null;
  /** PR-084.01 — the pair's real DexScreener page URL; `null` when unavailable. */
  url: string | null;
  priceUsd: number;
  priceChangePct24h: number | null;
  volume24hUsd: number | null;
  /** PR-084.02 — 6-hour volume window, for the Pool Curation Engine's Trending category; `null` when unavailable. */
  volume6hUsd: number | null;
  liquidityUsd: number | null;
  buys24h: number | null;
  sells24h: number | null;
  pairCreatedAt: number | null;
};

export function mapPair(raw: RawDexScreenerPair): Pair {
  return {
    chainId: raw.chainId,
    dexId: raw.dexId,
    baseToken: raw.baseToken,
    quoteTokenSymbol: raw.quoteToken?.symbol ?? null,
    quoteTokenAddress: raw.quoteToken?.address ?? null,
    pairAddress: raw.pairAddress ?? null,
    url: raw.url ?? null,
    priceUsd: Number(raw.priceUsd),
    priceChangePct24h: raw.priceChange?.h24 ?? null,
    volume24hUsd: raw.volume?.h24 ?? null,
    volume6hUsd: raw.volume?.h6 ?? null,
    liquidityUsd: raw.liquidity?.usd ?? null,
    buys24h: raw.txns?.h24?.buys ?? null,
    sells24h: raw.txns?.h24?.sells ?? null,
    pairCreatedAt: raw.pairCreatedAt ?? null,
  };
}

/** Filters to Base-chain pairs and sorts by 24h volume, descending. */
export function mapBasePairs(rawPairs: RawDexScreenerPair[] | null): Pair[] {
  const pairs = (rawPairs ?? []).filter((p) => p.chainId === "base").map(mapPair);
  return pairs.sort((a, b) => (b.volume24hUsd ?? 0) - (a.volume24hUsd ?? 0));
}

/**
 * Every pair returned for a set of looked-up token addresses, across
 * whichever chains DexScreener has them on — deliberately not filtered to
 * Base here (unlike `mapBasePairs`), since a token-address lookup can
 * legitimately return pairs on other chains too. Callers filter by each
 * project's own `chainId` (see `matchTrading`, `lib/intelligence/sources.ts`).
 */
export function mapTokenPairs(rawPairs: RawDexScreenerPair[] | null): Pair[] {
  return (rawPairs ?? []).map(mapPair);
}

/**
 * Wallet "Explore Base Tokens" search — one real Base token, derived from
 * DexScreener pairs. `priceUsd`/`changePct24h`/`imageUrl` come from the
 * token's most liquid Base pair; any of them may be `null` and is never
 * fabricated.
 */
export type SearchedBaseToken = {
  address: string;
  symbol: string;
  name: string;
  priceUsd: number | null;
  changePct24h: number | null;
  liquidityUsd: number | null;
  imageUrl: string | null;
  /** Set only by the Server Action, from Base Radar's own registry (matched by contract address) — never by DexScreener, which says nothing about trust. */
  project?: { name: string; verification: "verified" | "community" | "unverified" | "flagged" };
};

/** Below this pool liquidity a "token" is dust/unusable for discovery — a relevance floor, not a verification claim. */
export const MIN_SEARCH_LIQUIDITY_USD = 10_000;

/**
 * DexScreener's `/latest/dex/search` returns PAIRS across every chain
 * (capped at 30), including pairs that merely trade ON a DEX whose name
 * matches the query (searching "hydrex" returns tokens listed on the Hydrex
 * DEX, not just the HYDX token). This keeps only Base tokens whose own
 * symbol, name, or contract address actually contains the query, collapses
 * pairs to one entry per token address (its most liquid pair), drops dust,
 * and ranks exact symbol/name matches first, then by liquidity.
 */
export function mapSearchedBaseTokens(rawPairs: RawDexScreenerPair[] | null, query: string): SearchedBaseToken[] {
  const q = query.trim().toLowerCase();
  const best = new Map<string, RawDexScreenerPair>();
  for (const raw of rawPairs ?? []) {
    if (raw.chainId !== "base") continue;
    const token = raw.baseToken;
    const matches = token.symbol.toLowerCase().includes(q) || token.name.toLowerCase().includes(q) || token.address.toLowerCase().includes(q);
    if (!matches) continue;
    const key = token.address.toLowerCase();
    const current = best.get(key);
    if ((raw.liquidity?.usd ?? 0) > (current?.liquidity?.usd ?? -1)) best.set(key, raw);
  }

  const rank = (t: SearchedBaseToken) => (t.symbol.toLowerCase() === q || t.name.toLowerCase() === q ? 0 : 1);
  return [...best.values()]
    .filter((raw) => (raw.liquidity?.usd ?? 0) >= MIN_SEARCH_LIQUIDITY_USD)
    .map((raw): SearchedBaseToken => {
      const price = Number(raw.priceUsd);
      return {
        address: raw.baseToken.address,
        symbol: raw.baseToken.symbol,
        name: raw.baseToken.name,
        priceUsd: Number.isFinite(price) ? price : null,
        changePct24h: raw.priceChange?.h24 ?? null,
        liquidityUsd: raw.liquidity?.usd ?? null,
        imageUrl: raw.info?.imageUrl ?? null,
      };
    })
    .sort((a, b) => rank(a) - rank(b) || (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0));
}
