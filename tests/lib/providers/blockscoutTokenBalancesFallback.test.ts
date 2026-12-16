import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Urgent bug regression — Wallet Holdings showed ETH but zero ERC-20s
 * (including USDC), with the partial-data warning, for a real connected
 * wallet. Root-caused by a real, live request against Blockscout's PRO
 * host (not guessed): the configured `BLOCKSCOUT_API_KEY`'s plan does not
 * cover Base (chain 8453) — every call, including
 * `/addresses/{address}/token-balances`, returned `HTTP 402 {"error":
 * "Featured chain 8453 requires one of the following plans: Builder,
 * Business, Pro"}`. This is NOT a USDC-specific filtering/decimals/caching
 * bug — the request for the wallet's entire token list failed before any
 * token was ever seen.
 *
 * These tests guard the fix in `lib/providers/blockscout/client.ts`'s
 * `fetchAddressTokenBalances`: a 401/402/403 from the PRO host (only
 * possible when a key is configured) retries once against the public,
 * keyless host instead of failing the whole discovery call outright. A
 * non-auth failure (network error, 5xx, or a public-host failure) is never
 * retried a second time.
 *
 * `vi.resetModules()` + a dynamic `import()` of BOTH `client.ts` and
 * `common/errors` INSIDE each test (never a static top-level import of
 * `ProviderHttpError`) is deliberate: `client.ts` reads
 * `BLOCKSCOUT_API_KEY` once at module top-level, so changing it between
 * tests requires a fresh module instance — and `instanceof` only works
 * when the error class and the `catch` block come from that SAME fresh
 * instance, not a statically-imported one from before the reset.
 */
const address = "0xd6fF00000000000000000000000000000000f0d4";
const realUsdcEntry = [
  {
    value: "31700000",
    token: { address_hash: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", symbol: "USDC", name: "USD Coin", decimals: "6", type: "ERC-20", exchange_rate: "1.00", icon_url: null },
  },
];

vi.mock("@/lib/providers/common/utilities", () => ({ fetchJson: vi.fn() }));

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  delete process.env.BLOCKSCOUT_API_KEY;
});

describe("fetchAddressTokenBalances — Blockscout plan-tier fallback (USDC regression)", () => {
  it("falls back to the public host and returns real USDC data on a 402 plan-tier rejection from the PRO host", async () => {
    process.env.BLOCKSCOUT_API_KEY = "proapi_test_key";
    const { ProviderHttpError } = await import("@/lib/providers/common/errors");
    const { fetchJson } = await import("@/lib/providers/common/utilities");
    const mockFetchJson = vi.mocked(fetchJson);
    mockFetchJson.mockClear();
    mockFetchJson
      .mockRejectedValueOnce(new ProviderHttpError("blockscout", 402, "blockscout request failed: 402 .../token-balances"))
      .mockResolvedValueOnce(realUsdcEntry);

    const { fetchAddressTokenBalances } = await import("@/lib/providers/blockscout/client");
    const result = await fetchAddressTokenBalances(address);

    expect(result).toEqual(realUsdcEntry);
    expect(mockFetchJson).toHaveBeenCalledTimes(2);
    expect(mockFetchJson.mock.calls[0][1]).toContain("api.blockscout.com/8453");
    expect(mockFetchJson.mock.calls[1][1]).toContain("base.blockscout.com");
  });

  it("also falls back on 401 and 403 (the other real auth/plan-tier rejection codes)", async () => {
    for (const status of [401, 403]) {
      vi.resetModules();
      process.env.BLOCKSCOUT_API_KEY = "proapi_test_key";
      const { ProviderHttpError } = await import("@/lib/providers/common/errors");
      const { fetchJson } = await import("@/lib/providers/common/utilities");
      const mockFetchJson = vi.mocked(fetchJson);
      mockFetchJson.mockClear();
      mockFetchJson.mockRejectedValueOnce(new ProviderHttpError("blockscout", status, "rejected")).mockResolvedValueOnce(realUsdcEntry);

      const { fetchAddressTokenBalances } = await import("@/lib/providers/blockscout/client");
      const result = await fetchAddressTokenBalances(address);
      expect(result).toEqual(realUsdcEntry);
    }
  });

  it("does NOT fall back on a genuine non-auth failure (e.g. 500) — a real outage is never masked", async () => {
    process.env.BLOCKSCOUT_API_KEY = "proapi_test_key";
    const { ProviderHttpError } = await import("@/lib/providers/common/errors");
    const { fetchJson } = await import("@/lib/providers/common/utilities");
    const mockFetchJson = vi.mocked(fetchJson);
    mockFetchJson.mockClear();
    mockFetchJson.mockRejectedValueOnce(new ProviderHttpError("blockscout", 500, "server error"));

    const { fetchAddressTokenBalances } = await import("@/lib/providers/blockscout/client");
    await expect(fetchAddressTokenBalances(address)).rejects.toThrow();
    expect(mockFetchJson).toHaveBeenCalledTimes(1);
  });

  it("does NOT fall back when no API key is configured — there is nothing to fall back FROM (already the public host)", async () => {
    delete process.env.BLOCKSCOUT_API_KEY;
    const { ProviderHttpError } = await import("@/lib/providers/common/errors");
    const { fetchJson } = await import("@/lib/providers/common/utilities");
    const mockFetchJson = vi.mocked(fetchJson);
    mockFetchJson.mockClear();
    mockFetchJson.mockRejectedValueOnce(new ProviderHttpError("blockscout", 403, "rejected"));

    const { fetchAddressTokenBalances } = await import("@/lib/providers/blockscout/client");
    await expect(fetchAddressTokenBalances(address)).rejects.toThrow();
    expect(mockFetchJson).toHaveBeenCalledTimes(1);
  });
});
