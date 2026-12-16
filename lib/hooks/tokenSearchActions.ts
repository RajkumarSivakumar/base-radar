"use server";

/**
 * Wallet "Explore Base Tokens" search — thin Server Action over
 * `dexscreener.searchBaseTokens` (DexScreener sends no CORS headers for
 * browser-origin requests, same reason `holdingsActions.ts` exists). Returns
 * a discriminated result so the client can tell "provider failed" apart from
 * "no tokens matched" — never collapsing an error into an empty list.
 */

import { searchBaseTokens } from "@/lib/providers/dexscreener/service";
import type { SearchedBaseToken } from "@/lib/providers/dexscreener/mapper";
import { findRegistryProjectByTokenAddress } from "@/lib/tokens/registryMatch";

export type TokenSearchResult =
  { ok: true; tokens: SearchedBaseToken[] } | { ok: false };

const MIN_QUERY_LENGTH = 2;
const MAX_QUERY_LENGTH = 100;

export async function searchBaseTokensAction(
  query: string,
): Promise<TokenSearchResult> {
  const trimmed = typeof query === "string" ? query.trim() : "";
  if (trimmed.length < MIN_QUERY_LENGTH || trimmed.length > MAX_QUERY_LENGTH)
    return { ok: true, tokens: [] };
  const result = await searchBaseTokens(trimmed);
  if (!result.ok) return { ok: false };
  // Project name / verification come ONLY from Base Radar's registry, matched by contract address.
  return {
    ok: true,
    tokens: result.data.map((token) => {
      const project = findRegistryProjectByTokenAddress(token.address);
      return project ? { ...token, project } : token;
    }),
  };
}
