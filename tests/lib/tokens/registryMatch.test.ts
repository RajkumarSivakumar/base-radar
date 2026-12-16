import { describe, expect, it } from "vitest";

import { findRegistryProjectByTokenAddress, findRegistryTokenAddressByCoingeckoId } from "@/lib/tokens/registryMatch";

const REAL_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

describe("registry token identity", () => {
  it("identifies the canonical Base USDC contract as a verified registry project (case-insensitive)", () => {
    expect(findRegistryProjectByTokenAddress(REAL_USDC)).toMatchObject({ verification: "verified" });
    expect(findRegistryProjectByTokenAddress(REAL_USDC.toLowerCase())).not.toBeNull();
  });

  it("returns null for a contract the registry does not list — no trust claim either way", () => {
    expect(findRegistryProjectByTokenAddress("0x" + "1".repeat(40))).toBeNull();
    // A same-symbol look-alike is not the canonical contract, so it is not matched.
    expect(findRegistryProjectByTokenAddress("0x34628A64e2cF2BEBAa1cD2A0C0B0b0d1E1C2d3a4")).toBeNull();
  });

  it("maps a CoinGecko id to the registry's Base contract (so popular entries can be excluded by address), null when unlisted", () => {
    expect(findRegistryTokenAddressByCoingeckoId("usd-coin")?.toLowerCase()).toBe(REAL_USDC.toLowerCase());
    expect(findRegistryTokenAddressByCoingeckoId("definitely-not-a-coin")).toBeNull();
  });
});
