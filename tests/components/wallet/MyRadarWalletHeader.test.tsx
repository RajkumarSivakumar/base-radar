import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * My Radar header refinement — `MyRadarWalletHeader` is the wallet
 * identity/control area now rendered once, above `MyRadarNav`, on all four
 * My Radar routes. Mock shape matches `WalletButton.test.tsx`'s own
 * established convention — the disconnected state renders the real
 * `<WalletButton>`, which reads the same mocked `useWallet()` module.
 */
let mockWallet: {
  isConnected: boolean;
  isConnecting: boolean;
  isSupportedNetwork: boolean;
  address: `0x${string}` | undefined;
  ensName: string | null;
  chain: { id: number; name: string } | undefined;
  connector: unknown;
  connectors: { uid: string; id: string; name: string }[];
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  connectError: string | null;
  resetConnectError: ReturnType<typeof vi.fn>;
};

vi.mock("@/lib/hooks/useWallet", () => ({ useWallet: () => mockWallet }));
vi.mock("@/lib/hooks/useConnectorAvailability", () => ({ useConnectorAvailability: () => null }));

const { MyRadarWalletHeader } = await import("@/components/wallet/MyRadarWalletHeader");

const REAL_ADDRESS = "0xd6fF6BEeBe20030c80Ca932213b374153BbEf0d4" as `0x${string}`;

function resetMocks() {
  mockWallet = {
    isConnected: true,
    isConnecting: false,
    isSupportedNetwork: true,
    address: REAL_ADDRESS,
    ensName: null,
    chain: { id: 8453, name: "Base" },
    connector: undefined,
    connectors: [],
    connect: vi.fn(),
    disconnect: vi.fn(),
    connectError: null,
    resetConnectError: vi.fn(),
  };
}

describe("MyRadarWalletHeader", () => {
  it("connected state: shows Connected status, the real full address, and the Base network", () => {
    resetMocks();
    render(<MyRadarWalletHeader />);
    expect(screen.getByText("Connected")).toBeInTheDocument();
    expect(screen.getByText(REAL_ADDRESS)).toBeInTheDocument();
    expect(screen.getByText("Base")).toBeInTheDocument();
  });

  it("the address comes from the real connected account, never hardcoded", () => {
    resetMocks();
    const otherAddress = "0x9999999999999999999999999999999999999A" as `0x${string}`;
    mockWallet.address = otherAddress;
    render(<MyRadarWalletHeader />);
    expect(screen.getByText(otherAddress)).toBeInTheDocument();
    expect(screen.queryByText(REAL_ADDRESS)).not.toBeInTheDocument();
  });

  it("copies the real, full address via the shared CopyButton", async () => {
    resetMocks();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(<MyRadarWalletHeader />);
    const copyButton = screen.getByRole("button", { name: "Copy wallet address" });
    copyButton.click();
    await Promise.resolve();

    expect(writeText).toHaveBeenCalledWith(REAL_ADDRESS);
    expect(await screen.findByRole("button", { name: "Copied wallet address" })).toBeInTheDocument();
  });

  it("shows an unsupported-network warning instead of a plain Base badge when connected to the wrong chain", () => {
    resetMocks();
    mockWallet.isSupportedNetwork = false;
    render(<MyRadarWalletHeader />);
    expect(screen.getByText("Unsupported network")).toBeInTheDocument();
  });

  it("calls the real wagmi disconnect — no new disconnect mechanism", () => {
    resetMocks();
    render(<MyRadarWalletHeader />);
    screen.getByRole("button", { name: "Disconnect" }).click();
    expect(mockWallet.disconnect).toHaveBeenCalledTimes(1);
  });

  it("disconnected state: shows 'Not connected', no address, and a real Connect trigger — never stale identity", () => {
    resetMocks();
    mockWallet.isConnected = false;
    mockWallet.address = undefined;
    render(<MyRadarWalletHeader />);
    expect(screen.getByText("Not connected")).toBeInTheDocument();
    expect(screen.queryByText(REAL_ADDRESS)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Disconnect" })).not.toBeInTheDocument();
    expect(screen.queryByText("Connected")).not.toBeInTheDocument();
  });

  it("shows ENS name alongside the address when known, real, and available", () => {
    resetMocks();
    mockWallet.ensName = "radar.eth";
    render(<MyRadarWalletHeader />);
    expect(screen.getByText("radar.eth")).toBeInTheDocument();
    expect(screen.getByText(REAL_ADDRESS)).toBeInTheDocument();
  });

  it("links to the real BaseScan address page via the existing CHAIN_BRANDING explorer URL", () => {
    resetMocks();
    render(<MyRadarWalletHeader />);
    const link = screen.getByRole("link", { name: "View on BaseScan" });
    expect(link).toHaveAttribute("href", `https://basescan.org/address/${REAL_ADDRESS}`);
  });
});
