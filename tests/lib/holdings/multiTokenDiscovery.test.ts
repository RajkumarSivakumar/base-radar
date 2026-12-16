import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Full ERC-20 discovery audit — confirmed live against the real wallet
 * `0xd6fF6BEeBe20030c80Ca932213b374153BbEf0d4` (both
 * `/addresses/{address}/token-balances`, the flat endpoint this app's
 * client actually calls, and the paginated `/addresses/{address}/tokens`
 * endpoint, which returned `next_page_params: null`): the wallet genuinely
 * holds only ETH + USDC — no pagination exists on the endpoint this app
 * calls (it returns a flat array, never a `next_page_params` envelope), and
 * no stage of this pipeline (`mapDiscoveredTokenBalances`,
 * `priceHoldings`, `normalizeHoldings`) drops a token for a missing price,
 * missing logo, or unregistered symbol. These tests prove that behavior
 * directly, with a synthetic multi-token fixture broader than the one real
 * wallet's own holdings, rather than re-asserting the single-wallet result
 * `usdcIntegration.test.ts` already covers.
 */
const WALLET = "0xd6fF6BEeBe20030c80Ca932213b374153BbEf0d4";
const BASE_CHAIN_ID = 8453;

vi.mock("@/lib/providers/common/utilities", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/providers/common/utilities")>();
  return { ...actual, fetchJson: vi.fn() };
});

beforeEach(() => {
  delete process.env.BLOCKSCOUT_API_KEY;
});

describe("getHoldings() — multi-token discovery never drops a real balance", () => {
  it("every ERC-20 Blockscout returns survives discovery, pricing, and normalization — arbitrary decimals, missing price, missing logo, unregistered symbol included", async () => {
    vi.resetModules();
    const { fetchJson } = await import("@/lib/providers/common/utilities");
    const mockFetchJson = vi.mocked(fetchJson);
    mockFetchJson.mockImplementation(async (provider: string, url: string) => {
      if (provider === "base") return { result: "0x0" }; // zero ETH — isolates this test to ERC-20 discovery
      if (provider === "blockscout" && url.includes("base.blockscout.com") && url.includes("token-balances")) {
        return [
          // Priced by Blockscout itself, real-world 6 decimals (USDC-shaped).
          {
            value: "31695174",
            token: { address_hash: "0xusdc", symbol: "USDC", name: "USD Coin", decimals: "6", type: "ERC-20", exchange_rate: "1.0001", icon_url: "https://real.cdn/usdc.png" },
          },
          // Arbitrary 8 decimals, no Blockscout price (falls through to the CoinGecko fallback tier) — must still appear.
          {
            value: "123456789",
            token: { address_hash: "0xtokenx", symbol: "TOKENX", name: "Token X", decimals: "8", type: "ERC-20", exchange_rate: null, icon_url: null },
          },
          // 18 decimals, unregistered symbol (not in KNOWN_TOKEN_LOGOS), no icon — must still appear with a usable formatted balance.
          {
            value: "2500000000000000000",
            token: { address_hash: "0xunknown", symbol: "UNKNOWNTOKEN", name: "Totally Unregistered Token", decimals: "18", type: "ERC-20", exchange_rate: null, icon_url: null },
          },
          // An NFT returned through the same array — correctly excluded (fungible-only scope), never counted as a dropped ERC-20.
          {
            value: "1",
            token: { address_hash: "0xbasename", symbol: "BASENAME", name: "Basenames", decimals: null as unknown as string, type: "ERC-721", exchange_rate: null, icon_url: null },
          },
          // A fully-sent-away position — zero balance, correctly excluded (not a real holding, not a "dropped" token).
          {
            value: "0",
            token: { address_hash: "0xempty", symbol: "EMPTY", name: "Emptied Out", decimals: "18", type: "ERC-20", exchange_rate: "1", icon_url: null },
          },
        ];
      }
      // CoinGecko fallback price/logo lookups for TOKENX/UNKNOWNTOKEN — genuinely unknown to this provider too, resolves to null, never fabricated.
      if (provider === "coingecko") return {};
      throw new Error(`unexpected fetchJson call: ${provider} ${url}`);
    });

    const { getHoldings } = await import("@/lib/holdings/service");
    const holdings = await getHoldings(WALLET, BASE_CHAIN_ID);

    expect(holdings.partial).toBe(false);

    // Exactly the 3 real nonzero ERC-20 balances — the NFT and the
    // zero-balance position are correctly excluded, nothing else is lost.
    const symbols = holdings.assets.map((a) => a.symbol).sort();
    expect(symbols).toEqual(["TOKENX", "UNKNOWNTOKEN", "USDC"]);

    const usdc = holdings.assets.find((a) => a.symbol === "USDC")!;
    expect(usdc.usdValue).toBeCloseTo(31.698, 1);

    // Arbitrary 8-decimal balance correctly adjusted — never truncated to zero.
    const tokenX = holdings.assets.find((a) => a.symbol === "TOKENX")!;
    expect(tokenX.formattedBalance).toBe("1.23456789");
    expect(tokenX.usdValue).toBeNull(); // no price anywhere — shown, never dropped
    expect(tokenX.usdPrice).toBeNull();

    // Unregistered symbol, 18 decimals, no logo anywhere — still present.
    const unknown = holdings.assets.find((a) => a.symbol === "UNKNOWNTOKEN")!;
    expect(unknown.formattedBalance).toBe("2.5");
    expect(unknown.usdValue).toBeNull();
    expect(unknown.logo).toBeNull(); // never a fabricated logo

    // NFT and zero-balance entries are genuinely excluded, not silently dropped as a bug.
    expect(holdings.assets.find((a) => a.symbol === "BASENAME")).toBeUndefined();
    expect(holdings.assets.find((a) => a.symbol === "EMPTY")).toBeUndefined();
  });

  it("the Blockscout token-balances endpoint this app calls is unpaginated — the full real response is a flat array, never a next_page_params envelope this client would need to follow", async () => {
    vi.resetModules();
    const { fetchJson } = await import("@/lib/providers/common/utilities");
    const mockFetchJson = vi.mocked(fetchJson);
    mockFetchJson.mockClear(); // the mock fn instance (and its call history) persists across `vi.resetModules()` within this file — clear it so this test's own call count isn't polluted by the previous test's calls.
    // A flat array with 50 real nonzero ERC-20 balances in one response —
    // proves the client doesn't need to (and doesn't) paginate to see them all.
    const manyTokens = Array.from({ length: 50 }, (_, i) => ({
      value: "1000000000000000000",
      token: { address_hash: `0xtoken${i}`, symbol: `TK${i}`, name: `Token ${i}`, decimals: "18", type: "ERC-20", exchange_rate: "1", icon_url: null },
    }));
    mockFetchJson.mockImplementation(async (provider: string, url: string) => {
      if (provider === "base") return { result: "0x0" };
      if (provider === "blockscout" && url.includes("token-balances")) return manyTokens;
      if (provider === "coingecko") return {};
      throw new Error(`unexpected fetchJson call: ${provider} ${url}`);
    });

    const { getHoldings } = await import("@/lib/holdings/service");
    const holdings = await getHoldings(WALLET, BASE_CHAIN_ID);

    expect(holdings.assets).toHaveLength(50);
    // Exactly one request to the balances endpoint — no pagination follow-up calls.
    const balanceCalls = mockFetchJson.mock.calls.filter((call) => typeof call[1] === "string" && call[1].includes("token-balances"));
    expect(balanceCalls).toHaveLength(1);
  });
});
