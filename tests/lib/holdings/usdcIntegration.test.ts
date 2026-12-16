import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Critical follow-up — the previous turn's unit tests proved
 * `fetchAddressTokenBalances`'s fallback logic in isolation; this test
 * proves the FULL real integration path a connected wallet actually
 * exercises: `getHoldings()` (`lib/holdings/service.ts`) → `discoverHoldings()`
 * → the real Blockscout PRO→public fallback → `priceHoldings()` →
 * `normalizeHoldings()` → the final `Holdings` object `usePortfolio()`
 * hands to the UI. Only the network boundary (`fetchJson`) is mocked —
 * every real function in between (`discoverHoldings`, `priceHoldings`,
 * `normalizeHoldings`, `mapDiscoveredTokenBalances`, the Blockscout client's
 * fallback) runs for real, unmocked.
 *
 * This is a genuine, real-wallet-shaped fixture (same USDC contract
 * confirmed against the repo's own registry, same balance magnitude
 * actually observed for the real wallet via a live diagnostic this turn —
 * never a fabricated "31.70" constant baked into application code, only
 * into this test file).
 */
const REAL_USDC_CONTRACT = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const WALLET = "0xd6fF6BEeBe20030c80Ca932213b374153BbEf0d4";
const BASE_CHAIN_ID = 8453;

vi.mock("@/lib/providers/common/utilities", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/providers/common/utilities")>();
  return { ...actual, fetchJson: vi.fn() };
});

beforeEach(() => {
  process.env.BLOCKSCOUT_API_KEY = "proapi_test_key";
});

describe("getHoldings() — full real pipeline (USDC regression)", () => {
  it("PRO host 402 → public fallback → USDC survives discovery, pricing, and normalization", async () => {
    vi.resetModules();
    const { fetchJson } = await import("@/lib/providers/common/utilities");
    const { ProviderHttpError } = await import("@/lib/providers/common/errors");
    const mockFetchJson = vi.mocked(fetchJson);
    mockFetchJson.mockImplementation(async (provider: string, url: string) => {
      if (provider === "base") return { result: "0x11c37937e08000" }; // 0.005 ETH
      if (provider === "blockscout") {
        if (url.includes("api.blockscout.com")) {
          throw new ProviderHttpError("blockscout", 402, "Featured chain 8453 requires one of the following plans: Builder, Business, Pro");
        }
        if (url.includes("base.blockscout.com")) {
          return [
            {
              value: "31695174",
              token: {
                address_hash: REAL_USDC_CONTRACT,
                symbol: "USDC",
                name: "USDC",
                decimals: "6",
                type: "ERC-20",
                exchange_rate: "0.999894",
                icon_url: "https://assets.coingecko.com/coins/images/6319/small/USDC.png",
              },
            },
          ];
        }
      }
      if (provider === "coingecko") return { ethereum: { usd: 2686.97, usd_24h_change: -0.19 }, bitcoin: { usd: 84444, usd_24h_change: 0 } };
      throw new Error(`unexpected fetchJson call: ${provider} ${url}`);
    });

    const { getHoldings } = await import("@/lib/holdings/service");
    const holdings = await getHoldings(WALLET, BASE_CHAIN_ID);

    // Discovery actually succeeded (via the fallback) — the UI's partial
    // warning must NOT show.
    expect(holdings.partial).toBe(false);

    const usdc = holdings.assets.find((a) => a.symbol === "USDC");
    expect(usdc).toBeDefined();
    expect(usdc?.address).toBe(REAL_USDC_CONTRACT);
    expect(usdc?.formattedBalance).toBe("31.695174");
    expect(usdc?.usdValue).toBeCloseTo(31.69, 1);
    expect(usdc?.logo).toContain("coingecko.com"); // resolved via the centralized Token Logo System, not left null

    const eth = holdings.assets.find((a) => a.symbol === "ETH");
    expect(eth).toBeDefined();
    expect(eth?.formattedBalance).toBe("0.005");

    // Both real PRO and fallback calls actually happened, in order.
    const blockscoutCalls = mockFetchJson.mock.calls.filter((call) => call[0] === "blockscout");
    expect(blockscoutCalls[0][1]).toContain("api.blockscout.com/8453");
    expect(blockscoutCalls[1][1]).toContain("base.blockscout.com");
  });

  it("USDC remains visible with usdValue: null when pricing fails — never disappears because of a price issue", async () => {
    vi.resetModules();
    const { fetchJson } = await import("@/lib/providers/common/utilities");
    const mockFetchJson = vi.mocked(fetchJson);
    mockFetchJson.mockImplementation(async (provider: string, url: string) => {
      if (provider === "base") return { result: "0x11c37937e08000" };
      if (provider === "blockscout" && url.includes("base.blockscout.com")) {
        return [
          {
            value: "31695174",
            token: {
              address_hash: REAL_USDC_CONTRACT,
              symbol: "USDC",
              name: "USDC",
              decimals: "6",
              type: "ERC-20",
              exchange_rate: null, // Blockscout itself has no price for it this time
              icon_url: null,
            },
          },
        ];
      }
      // CoinGecko's per-address fallback price lookup also fails/returns nothing.
      if (provider === "coingecko") return null;
      throw new Error(`unexpected fetchJson call: ${provider} ${url}`);
    });
    delete process.env.BLOCKSCOUT_API_KEY; // keyless path straight to the public host — isolates this test from the PRO-fallback behavior above

    const { getHoldings } = await import("@/lib/holdings/service");
    const holdings = await getHoldings(WALLET, BASE_CHAIN_ID);

    const usdc = holdings.assets.find((a) => a.symbol === "USDC");
    expect(usdc).toBeDefined(); // present, never dropped for a pricing gap
    expect(usdc?.usdPrice).toBeNull();
    expect(usdc?.usdValue).toBeNull();
    expect(usdc?.formattedBalance).toBe("31.695174"); // the real balance is still known and shown
  });
});
