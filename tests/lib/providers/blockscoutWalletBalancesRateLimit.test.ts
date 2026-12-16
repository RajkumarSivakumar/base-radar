import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Regression — intermittent ETH-only / `partial: true` holdings in a real
 * browser. Root cause, reproduced against a running dev server (not
 * guessed): the shared "blockscout" rate-limit bucket (30 requests/60s,
 * consumed by alerts' whale/contract-detail scans, chain stats, etc.) was
 * exhausted, so `getAddressTokenBalances` threw `rate_limited` BEFORE any
 * HTTP request was sent. `discoverHoldings`'s `Promise.allSettled` turned
 * that into `tokens: []` + `partial: true`, while ETH (a different provider)
 * still succeeded. Wallet token balances now use their own bucket.
 */
const WALLET = "0xd6fF6BEeBe20030c80Ca932213b374153BbEf0d4";
const usdcEntry = [
  {
    value: "31695174",
    token: { address_hash: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", symbol: "USDC", name: "USD Coin", decimals: "6", type: "ERC-20", exchange_rate: "1.0", icon_url: null },
  },
];

vi.mock("@/lib/providers/common/utilities", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/providers/common/utilities")>();
  return { ...actual, fetchJson: vi.fn() };
});

async function load() {
  vi.resetModules();
  const utilities = await import("@/lib/providers/common/utilities");
  vi.mocked(utilities.fetchJson).mockReset();
  vi.mocked(utilities.fetchJson).mockResolvedValue(usdcEntry);
  const rateLimit = await import("@/lib/providers/common/rate-limit");
  rateLimit.resetRateLimitBucketsForTests();
  const service = await import("@/lib/providers/blockscout/service");
  return { rateLimit, service, fetchJson: vi.mocked(utilities.fetchJson) };
}

beforeEach(() => {
  delete process.env.BLOCKSCOUT_API_KEY;
});

describe("getAddressTokenBalances — rate-limit isolation", () => {
  it("still returns the wallet's tokens when the shared blockscout bucket is exhausted by other scans", async () => {
    const { rateLimit, service, fetchJson } = await load();
    for (let i = 0; i < 30; i++) rateLimit.tryAcquire("blockscout", { limit: 30, windowMs: 60_000 });
    // Sanity: the shared bucket really is exhausted.
    expect(rateLimit.tryAcquire("blockscout", { limit: 30, windowMs: 60_000 })).toBe(false);

    const result = await service.getAddressTokenBalances(WALLET);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toHaveLength(1);
      expect(result.data[0].symbol).toBe("USDC");
    }
    expect(fetchJson).toHaveBeenCalledTimes(1);
  });

  it("wallet lookups do not consume the shared blockscout budget", async () => {
    const { service, rateLimit } = await load();
    await service.getAddressTokenBalances("0x1111111111111111111111111111111111111111");
    await service.getAddressTokenBalances("0x2222222222222222222222222222222222222222");
    expect(rateLimit.getRateLimitStatus("blockscout", { limit: 30, windowMs: 60_000 })).toBeNull();
  });

  it("still fails honestly (rate_limited, no request sent) if the wallet bucket's own budget is exceeded", async () => {
    const { service, fetchJson } = await load();
    for (let i = 0; i < 30; i++) {
      const r = await service.getAddressTokenBalances(`0x${String(i).padStart(40, "0")}`);
      expect(r.ok).toBe(true);
    }
    const blocked = await service.getAddressTokenBalances("0x" + "f".repeat(40));
    // (error `code` is not asserted: vi.resetModules() yields two instances of the error class, defeating toProviderResult's instanceof mapping — an artifact of this test setup only.)
    expect(blocked.ok).toBe(false);
    expect(fetchJson).toHaveBeenCalledTimes(30);
  });
});
