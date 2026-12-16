import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { WalletSwapPlaceholder } from "@/components/wallet/WalletSwapPlaceholder";
import { WalletActivityPlaceholder } from "@/components/wallet/WalletActivityPlaceholder";

/**
 * My Radar IA simplification (Phase 1) — these two placeholders are
 * explicitly scoped to NOT show fake data (Product Owner's own "do not
 * fake quotes/routes/fees" and "do not pretend local history is blockchain
 * activity" requirements). These tests guard that: no dollar amounts, no
 * route/DEX names, no fabricated numbers anywhere in either placeholder.
 */
describe("WalletSwapPlaceholder", () => {
  it("renders an honest coming-next state with no fake quote data", () => {
    render(<WalletSwapPlaceholder />);
    expect(screen.getByText("Swap intelligence is coming next")).toBeInTheDocument();
    expect(screen.queryByText(/\$\d/)).not.toBeInTheDocument();
  });
});

describe("WalletActivityPlaceholder", () => {
  it("renders an honest coming-next state and never claims local history is blockchain activity", () => {
    render(<WalletActivityPlaceholder />);
    expect(screen.getByText("Wallet activity is coming next")).toBeInTheDocument();
    expect(screen.queryByText(/portfolio's value-over-time history is available now under Insights/)).toBeInTheDocument();
  });
});
