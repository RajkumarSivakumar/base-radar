"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";

import { formatPrice } from "@/lib/data/format";
import { KNOWN_TOKEN_LOGOS } from "@/lib/branding/tokenRegistry";
import { searchBaseTokensAction } from "@/lib/hooks/tokenSearchActions";
import { TokenLogo } from "@/components/branding/TokenLogo";
import { PriceChangeBadge } from "@/components/wallet/holdingsFormatting";
import type { CoinMarket } from "@/lib/providers/coingecko/service";
import type { SearchedBaseToken } from "@/lib/providers/dexscreener/mapper";

/** A popular-list entry. `address` is the registry's Base contract for it when Base Radar's registry lists one (CoinGecko market data carries none), else absent. */
export type AvailableToken = Pick<CoinMarket, "id" | "symbol" | "name" | "imageUrl" | "priceUsd" | "changePct24h"> & {
  address?: string | null;
};

/** An ERC-20 the connected wallet holds. */
export type HeldToken = { address: string; symbol: string; name: string };

/** How many tokens the section shows before the user searches. */
export const INITIAL_TOKEN_COUNT = 12;
/** Wait this long after the last keystroke before querying the provider. */
export const SEARCH_DEBOUNCE_MS = 300;
/** Shorter queries only filter the already-loaded popular list. */
export const MIN_REMOTE_QUERY_LENGTH = 2;

const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/;

type RemoteState = { query: string; status: "ok" | "error"; tokens: SearchedBaseToken[] };

/** One card's worth of data, whichever source it came from. */
type ExploreToken = {
  key: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  priceUsd: number | null;
  changePct24h: number | null;
  address: string | null;
  /** Base Radar registry match (by contract address) — the only source of a project name / verification marker. */
  project: SearchedBaseToken["project"] | null;
};

type AvailableTokensSectionProps = {
  /** Popular Base-ecosystem tokens (`getBaseEcosystemMarkets()`, market-cap ordered). Fetched server-side; never a hardcoded list. */
  tokens: AvailableToken[];
  /** Symbols the wallet holds (native ETH + ERC-20) — used ONLY for popular entries that have no contract address. */
  heldSymbols: string[];
  /** ERC-20s the wallet holds, from the same single `usePortfolio()` snapshot. Contract address is the authoritative identity for every token that has one. */
  heldTokens: HeldToken[];
  /** Whether a wallet is connected — only changes the wording of the native-ETH note. */
  isConnected: boolean;
  /** True when the popular-list fetch itself failed. */
  unavailable: boolean;
};

function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

function fromPopular(token: AvailableToken): ExploreToken {
  return {
    key: `popular:${token.id}`,
    symbol: token.symbol.toUpperCase(),
    name: token.name,
    imageUrl: token.imageUrl || null,
    priceUsd: token.priceUsd,
    changePct24h: token.changePct24h,
    address: token.address ?? null,
    project: null,
  };
}

function fromSearch(token: SearchedBaseToken): ExploreToken {
  return {
    key: `search:${token.address.toLowerCase()}`,
    symbol: token.symbol.toUpperCase(),
    name: token.name,
    imageUrl: token.imageUrl,
    priceUsd: token.priceUsd,
    changePct24h: token.changePct24h,
    address: token.address,
    project: token.project ?? null,
  };
}

const CARD = "flex flex-col gap-3 rounded-xl border border-radar-light-border bg-radar-light-surface/50 p-4 dark:border-white/10 dark:bg-white/[0.02]";
const MUTED = "text-radar-light-muted dark:text-radar-muted";

/**
 * Wallet — discovery plus real search.
 *
 * Empty query: "Popular on Base" (top `INITIAL_TOKEN_COUNT` not-held tokens).
 * Typing switches to "Search Results": after a debounce the query goes to the
 * Base token search (DexScreener via `searchBaseTokensAction`: symbol, name,
 * project name, full contract address) and is merged with popular-list
 * matches. Clearing returns to "Popular on Base".
 *
 * Identity / held exclusion: the CONTRACT ADDRESS is authoritative. Any token
 * with an address is excluded iff that exact address is held — a different
 * token sharing a held symbol still shows (look-alikes are told apart by the
 * address on their card). Symbol matching is only the fallback for popular
 * entries the registry has no contract for. Searching a held contract shows
 * "Already in your wallet" instead of the token.
 *
 * Native ETH is not an ERC-20: searching "ETH"/"Ethereum" shows an
 * informational native-asset note instead of an empty state (never a second
 * ETH holding).
 *
 * Trust: no "Verified" claim is inferred from a provider returning a token.
 * A project name / verification marker appears only when Base Radar's
 * registry matches the token's contract address.
 *
 * Race safety: each search effect run owns a `cancelled` flag, and a response
 * is only used if its `query` equals the current query, so an older response
 * can never overwrite a newer query's results.
 */
export function AvailableTokensSection({ tokens, heldSymbols, heldTokens, isConnected, unavailable }: AvailableTokensSectionProps) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [remote, setRemote] = useState<RemoteState | null>(null);

  const trimmed = query.trim();
  const debouncedTrimmed = debouncedQuery.trim();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (debouncedTrimmed.length < MIN_REMOTE_QUERY_LENGTH) return;
    let cancelled = false;
    searchBaseTokensAction(debouncedTrimmed)
      .then((result) => {
        if (cancelled) return;
        setRemote({ query: debouncedTrimmed, status: result.ok ? "ok" : "error", tokens: result.ok ? result.tokens : [] });
      })
      .catch(() => {
        if (cancelled) return;
        setRemote({ query: debouncedTrimmed, status: "error", tokens: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedTrimmed]);

  const heldSymbolSet = useMemo(() => new Set(heldSymbols.map((s) => s.toUpperCase())), [heldSymbols]);
  const heldByAddress = useMemo(() => new Map(heldTokens.map((t) => [t.address.toLowerCase(), t])), [heldTokens]);

  // Address is authoritative when the token has one; symbol only when it has none.
  const popular = useMemo(
    () => tokens.filter((t) => (t.address ? !heldByAddress.has(t.address.toLowerCase()) : !heldSymbolSet.has(t.symbol.toUpperCase()))),
    [tokens, heldByAddress, heldSymbolSet]
  );

  const q = trimmed.toLowerCase();
  const heldContractQuery = EVM_ADDRESS.test(trimmed) ? (heldByAddress.get(q) ?? null) : null;
  const nativeEthQuery = q === "eth" || q === "ethereum";

  const wantsRemote = trimmed.length >= MIN_REMOTE_QUERY_LENGTH && !heldContractQuery;
  const remoteIsCurrent = wantsRemote && remote !== null && remote.query === trimmed;
  const isSearching = wantsRemote && !remoteIsCurrent;
  const searchFailed = remoteIsCurrent && remote.status === "error";

  const results = useMemo<ExploreToken[]>(() => {
    if (!trimmed) return popular.slice(0, INITIAL_TOKEN_COUNT).map(fromPopular);
    if (heldContractQuery) return [];
    const local = popular
      .filter((t) => t.symbol.toLowerCase().includes(q) || t.name.toLowerCase().includes(q) || t.id.toLowerCase().includes(q))
      .map(fromPopular);
    const localIdentities = new Set(local.map((t) => `${t.symbol}|${t.name.toLowerCase()}`));
    const searched = (remoteIsCurrent ? remote.tokens : [])
      .filter((t) => !heldByAddress.has(t.address.toLowerCase()))
      .map(fromSearch)
      .filter((t) => !localIdentities.has(`${t.symbol}|${t.name.toLowerCase()}`));
    return [...local, ...searched];
  }, [trimmed, q, popular, remote, remoteIsCurrent, heldByAddress, heldContractQuery]);

  const hasNote = nativeEthQuery || heldContractQuery !== null;

  return (
    <section aria-label="Explore Base tokens" className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold text-radar-light-text dark:text-radar-white">Explore Base Tokens</h2>
        <p className={`text-sm ${MUTED}`}>Discover tokens you don&apos;t currently hold.</p>
      </div>

      <div className="relative">
        <Search className={`pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 ${MUTED}`} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search token, project, or contract address"
          aria-label="Search available tokens"
          className="w-full rounded-xl border border-radar-light-border bg-radar-light-surface/50 py-3 pr-4 pl-10 text-sm text-radar-light-text outline-none transition-colors placeholder:text-radar-light-muted focus-visible:ring-2 focus-visible:ring-radar-primary/50 dark:border-white/10 dark:bg-white/[0.02] dark:text-radar-white dark:placeholder:text-radar-muted"
        />
      </div>

      <p className={`text-xs font-medium uppercase tracking-wide ${MUTED}`}>{trimmed ? "Search Results" : "Popular on Base"}</p>

      {isSearching && (
        <p role="status" className={`text-sm ${MUTED}`}>
          Searching Base tokens…
        </p>
      )}
      {searchFailed && (
        <p role="alert" className="text-sm text-radar-warning">
          Token search is temporarily unavailable.
        </p>
      )}

      {!trimmed && unavailable ? (
        <p className={`text-sm ${MUTED}`}>Available-token data is currently unavailable.</p>
      ) : !trimmed && results.length === 0 ? (
        <p className={`text-sm ${MUTED}`}>No other Base ecosystem tokens to show right now.</p>
      ) : results.length > 0 || hasNote ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {nativeEthQuery && (
            <li className={CARD} data-testid="native-eth-note">
              <div className="flex items-center gap-3">
                <TokenLogo logoUrl={KNOWN_TOKEN_LOGOS.ETH.logoUrl} symbol="ETH" size={32} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-semibold text-radar-light-text dark:text-radar-white">ETH</span>
                  <span className={`truncate text-xs ${MUTED}`}>Ethereum</span>
                </div>
                <span className="shrink-0 rounded-full border border-radar-primary/25 px-2 py-0.5 text-[10px] font-medium text-radar-primary dark:border-radar-accent/25 dark:text-radar-accent">
                  Native
                </span>
              </div>
              <div className={`flex flex-col text-xs ${MUTED}`}>
                <span>Native asset on Base</span>
                <span>{isConnected ? "Already shown above under Native Asset" : "Connect a wallet to see your balance"}</span>
              </div>
            </li>
          )}
          {heldContractQuery && (
            <li className={CARD} data-testid="already-held-note">
              <div className="flex items-center gap-3">
                <TokenLogo symbol={heldContractQuery.symbol} size={32} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-semibold text-radar-light-text dark:text-radar-white">{heldContractQuery.symbol.toUpperCase()}</span>
                  <span className={`truncate text-xs ${MUTED}`}>{heldContractQuery.name}</span>
                </div>
              </div>
              <div className={`flex flex-col text-xs ${MUTED}`}>
                <span>Already in your wallet</span>
                <span className="font-mono" title={heldContractQuery.address}>
                  {shortAddress(heldContractQuery.address)}
                </span>
              </div>
            </li>
          )}
          {results.map((token) => (
            <li key={token.key} className={CARD}>
              <div className="flex items-center gap-3">
                <TokenLogo logoUrl={token.imageUrl} symbol={token.symbol} size={32} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-semibold text-radar-light-text dark:text-radar-white">{token.symbol}</span>
                  <span className={`truncate text-xs ${MUTED}`}>{token.name}</span>
                </div>
                <span className="shrink-0 rounded-full border border-radar-primary/25 px-2 py-0.5 text-[10px] font-medium text-radar-primary dark:border-radar-accent/25 dark:text-radar-accent">
                  Base
                </span>
              </div>
              {token.project && (
                <p className={`text-xs ${MUTED}`}>
                  Project: <span className="text-radar-light-text dark:text-radar-white">{token.project.name}</span>
                  {token.project.verification === "verified" && <span className="ml-1.5 font-medium text-radar-success">Verified in Base Radar</span>}
                  {token.project.verification === "flagged" && <span className="ml-1.5 font-medium text-radar-danger">Flagged in Base Radar</span>}
                </p>
              )}
              <div className="flex items-end justify-between gap-2">
                <div className="flex flex-col">
                  <span className="text-base font-medium text-radar-light-text dark:text-radar-white">
                    {token.priceUsd !== null ? formatPrice(token.priceUsd) : "Price unavailable"}
                  </span>
                  <PriceChangeBadge pct={token.changePct24h} />
                </div>
                {token.address && (
                  <span className={`font-mono text-[11px] ${MUTED}`} title={token.address}>
                    {shortAddress(token.address)}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        trimmed &&
        !isSearching &&
        !searchFailed && (
          <div className={`flex flex-col gap-0.5 text-sm ${MUTED}`}>
            <p>No Base tokens found for &lsquo;{trimmed}&rsquo;.</p>
            <p>Try a token symbol, project name, or contract address.</p>
          </div>
        )
      )}
    </section>
  );
}
