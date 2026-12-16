import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { WalletHoldingsCard, type WalletHoldingsCardProps } from "@/components/wallet/WalletHoldingsCard";

/**
 * My Radar IA simplification (Phase 1) — `WalletHoldingsCard` is the
 * primary Wallet screen's one real card. These tests cover the composition
 * this phase changed — which state it renders for each prop combination —
 * not the holdings architecture itself (`lib/holdings/*`, `usePortfolio()`),
 * which is unmodified and out of scope.
 *
 * Total-value single-source-of-truth fix — `WalletHoldingsCard` no longer
 * calls `useWallet()`/`usePortfolio()` itself (that now happens once, in
 * `WalletPrimarySection`); it's a pure presentational component driven by
 * props. These tests render it directly with explicit props instead of
 * mocking hook modules.
 */
vi.mock("@/lib/hooks/useConnectorAvailability", () => ({ useConnectorAvailability: () => null }));
vi.mock("@/lib/hooks/useWallet", () => ({ useWallet: () => DEFAULT_WALLET_BUTTON_MOCK }));
// `WalletButton` (rendered in the disconnected state) reads `useWallet()` itself.
const DEFAULT_WALLET_BUTTON_MOCK = {
  isConnected: false,
  isConnecting: false,
  isSupportedNetwork: true,
  address: undefined,
  ensName: null,
  chain: undefined,
  connector: undefined,
  connectors: [],
  connect: vi.fn(),
  disconnect: vi.fn(),
  connectError: null,
  resetConnectError: vi.fn(),
};

function baseProps(overrides: Partial<WalletHoldingsCardProps> = {}): WalletHoldingsCardProps {
  return {
    isConnected: true,
    isSupportedNetwork: true,
    assets: [],
    totalValue: 0,
    loading: false,
    refreshing: false,
    error: null,
    chainSupported: true,
    partial: false,
    lastUpdated: null,
    refresh: vi.fn(),
    ...overrides,
  };
}

describe("WalletHoldingsCard", () => {
  it("shows the disconnected empty state when no wallet is connected", () => {
    render(<WalletHoldingsCard {...baseProps({ isConnected: false })} />);
    expect(screen.getByText("No wallet connected")).toBeInTheDocument();
  });

  it("shows the unsupported-network empty state", () => {
    render(<WalletHoldingsCard {...baseProps({ isSupportedNetwork: false })} />);
    expect(screen.getByText("Unsupported network")).toBeInTheDocument();
  });

  it("shows a loading skeleton while holdings are loading", () => {
    render(<WalletHoldingsCard {...baseProps({ loading: true })} />);
    expect(screen.getByRole("status", { name: "Loading your holdings" })).toBeInTheDocument();
  });

  it("shows the real error message and a Try again action on error", () => {
    render(<WalletHoldingsCard {...baseProps({ error: "Couldn't reach the Base network." })} />);
    expect(screen.getByText("Couldn't reach the Base network.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("renders real holdings, total value, and the partial-data warning when partial is true — never suppressed", () => {
    render(
      <WalletHoldingsCard
        {...baseProps({
          partial: true,
          totalValue: 1500,
          assets: [{ address: null, name: "Ethereum", symbol: "ETH", formattedBalance: "1.5", usdValue: 1234.56, allocationPct: 82.3, logo: null, tokenType: "native" } as never],
        })}
      />
    );
    expect(screen.getByText("$1,500.00")).toBeInTheDocument();
    expect(screen.getByText("$1,234.56")).toBeInTheDocument();
    expect(screen.getByText("Ethereum")).toBeInTheDocument();
    expect(screen.getByText(/Some data couldn't be loaded/)).toBeInTheDocument();
  });

  it("does not show the partial-data warning when partial is false", () => {
    render(
      <WalletHoldingsCard
        {...baseProps({
          assets: [{ address: null, name: "Ethereum", symbol: "ETH", formattedBalance: "1.5", usdValue: 1234.56, allocationPct: 100, logo: null, tokenType: "native" } as never],
        })}
      />
    );
    expect(screen.queryByText(/Some data couldn't be loaded/)).not.toBeInTheDocument();
  });

  it("renders a real token logo via the shared TokenLogo component when one is known", () => {
    const { container } = render(
      <WalletHoldingsCard
        {...baseProps({
          assets: [
            {
              address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
              name: "USD Coin",
              symbol: "USDC",
              formattedBalance: "31.70",
              usdValue: 31.7,
              allocationPct: 100,
              logo: "https://coin-images.coingecko.com/coins/images/6319/large/USDC.png",
              tokenType: "erc20",
            } as never,
          ],
        })}
      />
    );
    const img = container.querySelector("img");
    expect(img).not.toBeNull();
    expect(img).toHaveAttribute("src", expect.stringContaining("coingecko.com"));
  });

  it("shows a real 24h price-change badge for ETH, and never fabricates one for an ERC-20 holding", () => {
    render(
      <WalletHoldingsCard
        {...baseProps({
          assets: [
            { address: null, name: "Ethereum", symbol: "ETH", formattedBalance: "0.005", usdValue: 13.44, allocationPct: 100, logo: null, priceChangePct24h: 2.4, tokenType: "native" } as never,
            { address: "0xusdc", name: "USD Coin", symbol: "USDC", formattedBalance: "31.70", usdValue: 31.7, allocationPct: 70.2, logo: null, priceChangePct24h: null, tokenType: "erc20" } as never,
          ],
        })}
      />
    );
    expect(screen.getByText("+2.4%")).toBeInTheDocument();
    expect(screen.getAllByTitle("24h price change")).toHaveLength(1);
    expect(screen.getByText("70.2%")).toBeInTheDocument();
  });

  it("renders ERC-20 holdings as a grid of individual cards, not a single stretched row — native ETH is never one of them", () => {
    const { container } = render(
      <WalletHoldingsCard
        {...baseProps({
          assets: [
            { address: null, name: "Ethereum", symbol: "ETH", formattedBalance: "0.005", usdValue: 13.44, allocationPct: 29.8, logo: null, tokenType: "native" } as never,
            { address: "0xusdc", name: "USD Coin", symbol: "USDC", formattedBalance: "31.70", usdValue: 31.7, allocationPct: 70.2, logo: null, tokenType: "erc20" } as never,
            { address: "0xaero", name: "Aerodrome", symbol: "AERO", formattedBalance: "10", usdValue: 5, allocationPct: 10, logo: null, tokenType: "erc20" } as never,
          ],
        })}
      />
    );
    const grid = container.querySelector("ul.grid");
    expect(grid).not.toBeNull();
    expect(grid?.className).toContain("sm:grid-cols-2");
    expect(grid?.className).toContain("xl:grid-cols-3");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("highlights native ETH in its own dedicated section, never as an ordinary holding card", () => {
    render(
      <WalletHoldingsCard
        {...baseProps({
          assets: [{ address: null, name: "Ethereum", symbol: "ETH", formattedBalance: "0.005", usdValue: 13.44, allocationPct: 100, logo: null, tokenType: "native" } as never],
        })}
      />
    );
    expect(screen.getByText("Native Asset")).toBeInTheDocument();
    expect(screen.getByText("Your Holdings")).toBeInTheDocument();
    expect(screen.getByText("No ERC-20 tokens held on Base yet.")).toBeInTheDocument();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("renders Total Asset Value as a plain summary with Refresh/Export, a holdings count, and balance, value and allocation as separate facts", () => {
    render(
      <WalletHoldingsCard
        {...baseProps({
          totalValue: 45.24,
          assets: [
            { address: null, name: "Ethereum", symbol: "ETH", formattedBalance: "0.005", usdValue: 13.54, allocationPct: 29.9, logo: null, tokenType: "native" } as never,
            { address: "0xusdc", name: "USD Coin", symbol: "USDC", formattedBalance: "31.695174", usdValue: 31.69, allocationPct: 70.1, logo: null, priceChangePct24h: null, tokenType: "erc20" } as never,
          ],
        })}
      />
    );
    expect(screen.getByText("Total Asset Value")).toBeInTheDocument();
    expect(screen.getByText("$45.24")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh holdings" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export" })).toBeInTheDocument();
    expect(screen.getByText("1 asset")).toBeInTheDocument();
    expect(screen.getByText("31.695174 USDC")).toBeInTheDocument(); // balance
    expect(screen.getByText("$31.69")).toBeInTheDocument(); // portfolio value
    expect(screen.getByText("70.1%")).toBeInTheDocument(); // allocation
    // ERC-20 has no real 24h data and there is no portfolio-level change: no change badge at all.
    expect(screen.queryByTitle("24h price change")).not.toBeInTheDocument();
  });

  it("shows a real zero-ETH state in the Native Asset section when the wallet genuinely holds no ETH", () => {
    render(
      <WalletHoldingsCard
        {...baseProps({
          assets: [{ address: "0xusdc", name: "USD Coin", symbol: "USDC", formattedBalance: "31.70", usdValue: 31.7, allocationPct: 100, logo: null, tokenType: "erc20" } as never],
        })}
      />
    );
    expect(screen.getByText("0 ETH")).toBeInTheDocument();
    expect(screen.getByText("Ethereum")).toBeInTheDocument();
  });
});
