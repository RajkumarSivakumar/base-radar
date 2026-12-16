/**
 * Token search — identifies a Base token as a KNOWN Base Radar registry
 * project, by contract address only. This is the sole source for any
 * project name / verification marker on a search result: DexScreener
 * returning a token says nothing about trust, so a token the registry
 * doesn't list gets no marker at all (never an "unverified" accusation).
 */

import { SEED_PROJECTS } from "@/data/projects/seed";
import type { VerificationStatus } from "@/data/projects/enums";

export type RegistryTokenMatch = { name: string; verification: VerificationStatus };

let byAddress: Map<string, RegistryTokenMatch> | null = null;

function index(): Map<string, RegistryTokenMatch> {
  if (byAddress) return byAddress;
  byAddress = new Map();
  for (const project of SEED_PROJECTS) {
    for (const contract of project.contracts) {
      if (contract.chain !== "base" || contract.type !== "token") continue;
      byAddress.set(contract.address.toLowerCase(), { name: project.name, verification: project.verification.status });
    }
  }
  return byAddress;
}

export function findRegistryProjectByTokenAddress(address: string): RegistryTokenMatch | null {
  return index().get(address.toLowerCase()) ?? null;
}

const addressByCoingeckoId = new Map<string, string>();
let coingeckoIndexed = false;

/**
 * The Base token contract the registry has on file for a CoinGecko id —
 * lets popular-list entries (CoinGecko market data carries no per-chain
 * address) be matched against held wallet contracts by ADDRESS. `null` when
 * the registry doesn't list it, in which case callers fall back to symbol.
 */
export function findRegistryTokenAddressByCoingeckoId(coingeckoId: string): string | null {
  if (!coingeckoIndexed) {
    for (const project of SEED_PROJECTS) {
      const id = project.providerIds.coingeckoId;
      const token = project.contracts.find((c) => c.chain === "base" && c.type === "token");
      if (id && token) addressByCoingeckoId.set(id, token.address);
    }
    coingeckoIndexed = true;
  }
  return addressByCoingeckoId.get(coingeckoId) ?? null;
}
