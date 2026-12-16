import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { NativeAssetCard } from "@/components/wallet/NativeAssetCard";
import type { HoldingAsset } from "@/lib/holdings/types";

function ethAsset(overrides: Partial<HoldingAsset> = {}): HoldingAsset {
  return {
    address: null,
    symbol: "ETH",
    name: "Ethereum",
    logo: null,
    balance: BigInt("5080812799572468"),
    decimals: 18,
    formattedBalance: "0.005080812799572468",
    usdPrice: 2696.62,
    usdValue: 13.7,
    allocationPct: 100,
    priceChangePct24h: 0.8,
    chain: "base",
    verified: null,
    tokenType: "native",
    ...overrides,
  };
}

describe("NativeAssetCard", () => {
  it("highlights the real ETH balance, current price, and a real 24h change", () => {
    render(<NativeAssetCard asset={ethAsset()} />);
    expect(screen.getByText("Ethereum")).toBeInTheDocument();
    expect(screen.getAllByText("ETH").length).toBeGreaterThan(0);
    expect(screen.getByText("0.005080812799572468 ETH")).toBeInTheDocument();
    expect(screen.getByText("$13.70")).toBeInTheDocument();
    expect(screen.getByText("+0.8%")).toBeInTheDocument();
  });

  it("shows 'Trend unavailable' instead of fabricating a percentage when 24h change is unknown", () => {
    render(<NativeAssetCard asset={ethAsset({ priceChangePct24h: null })} />);
    expect(screen.getByText("Trend unavailable")).toBeInTheDocument();
    expect(screen.queryByTitle("24h price change")).not.toBeInTheDocument();
  });

  it("stays visible with 'Price unavailable' when usdValue is null, rather than disappearing", () => {
    render(<NativeAssetCard asset={ethAsset({ usdValue: null, usdPrice: null, priceChangePct24h: null })} />);
    expect(screen.getByText("Ethereum")).toBeInTheDocument();
    expect(screen.getByText("Price unavailable")).toBeInTheDocument();
  });

  it("shows a real '0 ETH' state when the wallet genuinely holds no ETH, never hiding the native asset section", () => {
    render(<NativeAssetCard asset={null} />);
    expect(screen.getByText("Ethereum")).toBeInTheDocument();
    expect(screen.getByText("0 ETH")).toBeInTheDocument();
  });
});
