import { beforeEach, describe, expect, it, vi } from "vitest";

import { mapSearchedBaseTokens } from "@/lib/providers/dexscreener/mapper";
import type { RawDexScreenerPair } from "@/lib/providers/dexscreener/client";

/**
 * Fixtures mirror live `/latest/dex/search?q=hydrex` behavior (captured
 * during the investigation): the response is PAIRS across chains, includes
 * unrelated tokens that merely trade on the Hydrex DEX (DEXTF, MCADE...),
 * and the HYDX token's own pair carries `info.imageUrl`.
 */
function pair(over: Partial<RawDexScreenerPair> & { token: { address: string; name: string; symbol: string } }): RawDexScreenerPair {
  const { token, ...rest } = over;
  return {
    chainId: "base",
    dexId: "hydrex",
    baseToken: token,
    priceUsd: "0.033",
    priceChange: { h24: -3.3 },
    liquidity: { usd: 800_000 },
    ...rest,
  };
}

const HYDX = { address: "0x00000e7ea5e6472e90a5e5c8bb4e5e9dd8d6ee25", name: "Hydrex", symbol: "HYDX" };
const DEXTF = { address: "0xB69bBB15aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", name: "Memento", symbol: "DEXTF" };

describe("mapSearchedBaseTokens", () => {
  it("'hydrex': keeps the HYDX token and drops tokens that merely trade on the Hydrex DEX", () => {
    const out = mapSearchedBaseTokens(
      [pair({ token: DEXTF }), pair({ token: HYDX, info: { imageUrl: "https://cdn/hydx.png" } })],
      "hydrex"
    );
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ symbol: "HYDX", name: "Hydrex", address: HYDX.address, priceUsd: 0.033, changePct24h: -3.3, imageUrl: "https://cdn/hydx.png" });
  });

  it("drops non-Base pairs", () => {
    expect(mapSearchedBaseTokens([pair({ chainId: "ethereum", token: HYDX })], "hydrex")).toEqual([]);
  });

  it("collapses a token's many pairs to one entry using its most liquid pair", () => {
    const out = mapSearchedBaseTokens(
      [pair({ token: HYDX, liquidity: { usd: 20_000 }, priceUsd: "0.01" }), pair({ token: HYDX, liquidity: { usd: 900_000 }, priceUsd: "0.04" })],
      "hydx"
    );
    expect(out).toHaveLength(1);
    expect(out[0].priceUsd).toBe(0.04);
    expect(out[0].liquidityUsd).toBe(900_000);
  });

  it("drops dust (< $10k liquidity) tokens", () => {
    expect(mapSearchedBaseTokens([pair({ token: HYDX, liquidity: { usd: 500 } })], "hydx")).toEqual([]);
    expect(mapSearchedBaseTokens([pair({ token: HYDX, liquidity: undefined })], "hydx")).toEqual([]);
  });

  it("ranks exact symbol/name matches before partial matches, then by liquidity", () => {
    const out = mapSearchedBaseTokens(
      [
        pair({ token: { address: "0x1", name: "USDC Wrapper Deluxe", symbol: "USDCW" }, liquidity: { usd: 9_000_000 } }),
        pair({ token: { address: "0x2", name: "USD Coin", symbol: "USDC" }, liquidity: { usd: 100_000 } }),
      ],
      "usdc"
    );
    expect(out.map((t) => t.symbol)).toEqual(["USDC", "USDCW"]);
  });

  it("matches by contract address", () => {
    const out = mapSearchedBaseTokens([pair({ token: HYDX })], HYDX.address);
    expect(out.map((t) => t.symbol)).toEqual(["HYDX"]);
  });

  it("keeps a token with no price/change/logo, with those fields null — never fabricated", () => {
    const out = mapSearchedBaseTokens([pair({ token: HYDX, priceUsd: "not-a-number", priceChange: undefined })], "hydx");
    expect(out[0]).toMatchObject({ priceUsd: null, changePct24h: null, imageUrl: null });
  });

  it("returns [] for a nonsense query or a null/empty response", () => {
    expect(mapSearchedBaseTokens([pair({ token: HYDX })], "xyz-not-a-real-token")).toEqual([]);
    expect(mapSearchedBaseTokens(null, "hydrex")).toEqual([]);
  });
});

vi.mock("@/lib/providers/common/utilities", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/providers/common/utilities")>();
  return { ...actual, fetchJson: vi.fn() };
});

describe("searchBaseTokensAction", () => {
  beforeEach(() => vi.resetModules());

  async function load(impl: (provider: string, url: string) => unknown) {
    vi.resetModules();
    const { fetchJson } = await import("@/lib/providers/common/utilities");
    const mock = vi.mocked(fetchJson);
    mock.mockReset();
    mock.mockImplementation(async (p: string, u: string) => impl(p, u) as never);
    const { searchBaseTokensAction } = await import("@/lib/hooks/tokenSearchActions");
    return { searchBaseTokensAction, mock };
  }

  it("uses the keyword search endpoint for text and returns matching Base tokens", async () => {
    const { searchBaseTokensAction, mock } = await load(() => ({ pairs: [pair({ token: DEXTF }), pair({ token: HYDX })] }));
    const result = await searchBaseTokensAction("hydrex");
    expect(result).toMatchObject({ ok: true });
    if (result.ok) expect(result.tokens.map((t) => t.symbol)).toEqual(["HYDX"]);
    expect(String(mock.mock.calls[0][1])).toContain("/latest/dex/search?q=hydrex");
  });

  it("uses the token-lookup endpoint for a full contract address", async () => {
    const { searchBaseTokensAction, mock } = await load(() => ({ pairs: [pair({ token: HYDX })] }));
    const result = await searchBaseTokensAction(HYDX.address);
    expect(result.ok && result.tokens[0].symbol).toBe("HYDX");
    expect(String(mock.mock.calls[0][1])).toContain(`/latest/dex/tokens/${HYDX.address}`);
  });

  it("returns ok:false (not an empty list) when the provider fails", async () => {
    const { searchBaseTokensAction } = await load(() => {
      throw new Error("boom");
    });
    expect(await searchBaseTokensAction("hydrex")).toEqual({ ok: false });
  });

  it("enriches results with a project name / verification ONLY for contracts in Base Radar's registry", async () => {
    const REAL_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
    const { searchBaseTokensAction } = await load(() => ({
      pairs: [
        pair({ token: { address: REAL_USDC, name: "USD Coin", symbol: "USDC" } }),
        pair({ token: { address: "0x34628A64e2cF2BEBAa1cD2A0C0B0b0d1E1C2d3a4", name: "USDC Down Cat", symbol: "USDC" } }),
      ],
    }));
    const result = await searchBaseTokensAction("usdc");
    expect(result.ok).toBe(true);
    if (result.ok) {
      const real = result.tokens.find((t) => t.address === REAL_USDC);
      const lookalike = result.tokens.find((t) => t.name === "USDC Down Cat");
      expect(real?.project).toMatchObject({ verification: "verified" });
      expect(lookalike?.project).toBeUndefined(); // returned by DexScreener ≠ trusted
    }
  });

  it("does not hit the provider for too-short or oversized queries", async () => {
    const { searchBaseTokensAction, mock } = await load(() => ({ pairs: [] }));
    expect(await searchBaseTokensAction("a")).toEqual({ ok: true, tokens: [] });
    expect(await searchBaseTokensAction("x".repeat(101))).toEqual({ ok: true, tokens: [] });
    expect(mock).not.toHaveBeenCalled();
  });

  it("a nonsense query yields an ok, empty list (provider answered, nothing matched)", async () => {
    const { searchBaseTokensAction } = await load(() => ({ pairs: null }));
    expect(await searchBaseTokensAction("xyz-not-a-real-token")).toEqual({ ok: true, tokens: [] });
  });
});
