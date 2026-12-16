import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { SearchedBaseToken } from "@/lib/providers/dexscreener/mapper";

/**
 * Explore Base Tokens — popular discovery list + real (broader-than-the-list)
 * search. The search Server Action is mocked so provider results, latency,
 * errors and response ordering are deterministic.
 */
type SearchResult = { ok: true; tokens: SearchedBaseToken[] } | { ok: false };
const searchMock = vi.fn<(q: string) => Promise<SearchResult>>();
vi.mock("@/lib/hooks/tokenSearchActions", () => ({ searchBaseTokensAction: (q: string) => searchMock(q) }));

const { AvailableTokensSection, INITIAL_TOKEN_COUNT } = await import("@/components/wallet/AvailableTokensSection");
type AvailableToken = Parameters<typeof AvailableTokensSection>[0]["tokens"][number];

const REAL_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const OTHER_USDC = "0x34628A64e2cF2BEBAa1cD2A0C0B0b0d1E1C2d3a4";
const HYDX = "0x00000e7ea5e6472e90a5e5c8bb4e5e9dd8d6ee25";

const POPULAR: AvailableToken[] = [
  { id: "usd-coin", symbol: "usdc", name: "USD Coin", imageUrl: "https://real.cdn/usdc.png", priceUsd: 1, changePct24h: 0.01 },
  { id: "aerodrome-finance", symbol: "aero", name: "Aerodrome", imageUrl: "https://real.cdn/aero.png", priceUsd: 0.85, changePct24h: -3.2 },
];

function searched(overrides: Partial<SearchedBaseToken> = {}): SearchedBaseToken {
  return { address: HYDX, symbol: "HYDX", name: "Hydrex", priceUsd: 0.033, changePct24h: -3.3, liquidityUsd: 814_519, imageUrl: "https://real.cdn/hydx.png", ...overrides };
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

function renderSection(props: Partial<Parameters<typeof AvailableTokensSection>[0]> = {}) {
  return render(<AvailableTokensSection tokens={POPULAR} heldSymbols={[]} heldTokens={[]} isConnected={true} unavailable={false} {...props} />);
}
const box = () => screen.getByRole("searchbox", { name: "Search available tokens" });

beforeEach(() => {
  searchMock.mockReset();
  searchMock.mockResolvedValue({ ok: true, tokens: [] });
});

describe("AvailableTokensSection — popular list", () => {
  it("renders the popular list under 'Popular on Base', capped at INITIAL_TOKEN_COUNT, without calling the search provider", () => {
    const many: AvailableToken[] = Array.from({ length: 30 }, (_, i) => ({ id: `t-${i}`, symbol: `TK${i}`, name: `Token ${i}`, imageUrl: "", priceUsd: 1, changePct24h: null }));
    renderSection({ tokens: many });
    expect(screen.getByText("Explore Base Tokens")).toBeInTheDocument();
    expect(screen.getByText("Popular on Base")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(INITIAL_TOKEN_COUNT);
    expect(searchMock).not.toHaveBeenCalled();
  });

  it("excludes popular tokens the wallet holds by symbol (popular entries have no contract address)", () => {
    renderSection({ heldSymbols: ["USDC"] });
    expect(screen.queryByText("USDC")).not.toBeInTheDocument();
    expect(screen.getByText("AERO")).toBeInTheDocument();
  });

  it("never shows balances or swap actions", () => {
    renderSection();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /swap/i })).not.toBeInTheDocument();
  });

  it("shows the unavailable message for the popular list but keeps search usable", async () => {
    searchMock.mockResolvedValue({ ok: true, tokens: [searched()] });
    renderSection({ tokens: [], unavailable: true });
    expect(screen.getByText("Available-token data is currently unavailable.")).toBeInTheDocument();
    await userEvent.setup().type(box(), "hydrex");
    expect(await screen.findByText("Hydrex")).toBeInTheDocument();
  });
});

describe("AvailableTokensSection — search", () => {
  it("'hydrex' reaches beyond the curated list: heading switches to Search Results and the provider token is shown with Base badge and address", async () => {
    searchMock.mockResolvedValue({ ok: true, tokens: [searched()] });
    renderSection();
    await userEvent.setup().type(box(), "hydrex");

    expect(await screen.findByText("Hydrex")).toBeInTheDocument();
    expect(screen.getByText("Search Results")).toBeInTheDocument();
    expect(screen.queryByText("Popular on Base")).not.toBeInTheDocument();
    expect(screen.getByText("Base")).toBeInTheDocument();
    expect(screen.getByTitle(HYDX)).toHaveTextContent("0x0000…ee25");
    expect(screen.getByText("-3.3%")).toBeInTheDocument();
    expect(searchMock).toHaveBeenCalledWith("hydrex");
  });

  it("debounces: typing fast sends one provider request for the final query", async () => {
    renderSection();
    await userEvent.setup().type(box(), "hydrex");
    await waitFor(() => expect(searchMock).toHaveBeenCalled());
    expect(searchMock).toHaveBeenCalledTimes(1);
    expect(searchMock).toHaveBeenCalledWith("hydrex");
  });

  it("symbol and project-name searches also match the popular list locally (e.g. 'aerodrome' via its id)", async () => {
    renderSection();
    await userEvent.setup().type(box(), "aerodrome");
    expect(await screen.findByText("AERO")).toBeInTheDocument();
    expect(screen.queryByText("USDC")).not.toBeInTheDocument();
  });

  it("contract-address search is supported: the full address is sent to the provider and the match is shown", async () => {
    searchMock.mockResolvedValue({ ok: true, tokens: [searched({ address: HYDX })] });
    renderSection();
    await userEvent.setup().type(box(), HYDX);
    expect(await screen.findByText("Hydrex")).toBeInTheDocument();
    expect(searchMock).toHaveBeenCalledWith(HYDX);
    expect(screen.queryByText(/isn't supported|isn't available/)).not.toBeInTheDocument();
  });

  it("shows a loading state while the provider is queried", async () => {
    const d = deferred<SearchResult>();
    searchMock.mockReturnValue(d.promise);
    renderSection();
    await userEvent.setup().type(box(), "hydrex");
    expect(await screen.findByRole("status")).toHaveTextContent("Searching Base tokens…");
    d.resolve({ ok: true, tokens: [searched()] });
    expect(await screen.findByText("Hydrex")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("empty results show contextual messaging, not a bare 'No tokens match'", async () => {
    renderSection();
    await userEvent.setup().type(box(), "xyz-not-a-real-token");
    expect(await screen.findByText(/No Base tokens found for/)).toHaveTextContent("xyz-not-a-real-token");
    expect(screen.getByText("Try a token symbol, project name, or contract address.")).toBeInTheDocument();
  });

  it("a provider error shows 'Token search is temporarily unavailable.' — never a fake 'no results'", async () => {
    searchMock.mockResolvedValue({ ok: false });
    renderSection();
    await userEvent.setup().type(box(), "hydrex");
    expect(await screen.findByRole("alert")).toHaveTextContent("Token search is temporarily unavailable.");
    expect(screen.queryByText(/No Base tokens found/)).not.toBeInTheDocument();
  });

  it("a thrown request is also surfaced as unavailable", async () => {
    searchMock.mockRejectedValue(new Error("network"));
    renderSection();
    await userEvent.setup().type(box(), "hydrex");
    expect(await screen.findByRole("alert")).toHaveTextContent("Token search is temporarily unavailable.");
  });

  it("an older, slower response can never overwrite a newer query's results", async () => {
    const slow = deferred<SearchResult>();
    const fast = deferred<SearchResult>();
    searchMock.mockImplementation((q) => (q === "aa" ? slow.promise : fast.promise));
    const user = userEvent.setup();
    renderSection();

    await user.type(box(), "aa");
    await waitFor(() => expect(searchMock).toHaveBeenCalledWith("aa"));
    await user.clear(box());
    await user.type(box(), "bb");
    await waitFor(() => expect(searchMock).toHaveBeenCalledWith("bb"));

    fast.resolve({ ok: true, tokens: [searched({ address: "0xbbbb", symbol: "BBTOKEN", name: "Bee Bee" })] });
    expect(await screen.findByText("Bee Bee")).toBeInTheDocument();
    slow.resolve({ ok: true, tokens: [searched({ address: "0xaaaa", symbol: "AATOKEN", name: "Ay Ay" })] });
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 20));

    expect(screen.getByText("Bee Bee")).toBeInTheDocument();
    expect(screen.queryByText("Ay Ay")).not.toBeInTheDocument();
  });

  it("clearing the query returns to Popular on Base", async () => {
    searchMock.mockResolvedValue({ ok: true, tokens: [searched()] });
    const user = userEvent.setup();
    renderSection();
    await user.type(box(), "hydrex");
    await screen.findByText("Hydrex");
    await user.clear(box());
    expect(screen.getByText("Popular on Base")).toBeInTheDocument();
    expect(screen.queryByText("Search Results")).not.toBeInTheDocument();
    expect(screen.queryByText("Hydrex")).not.toBeInTheDocument();
    expect(screen.getByText("AERO")).toBeInTheDocument();
  });
});

describe("AvailableTokensSection — held-token exclusion by contract address", () => {
  const HELD_USDC = { address: REAL_USDC, symbol: "USDC", name: "USD Coin" };

  it("REGRESSION: the exact held USDC contract is absent from a 'USDC' search; same-symbol look-alikes and syrupUSDC remain, told apart by address", async () => {
    searchMock.mockResolvedValue({
      ok: true,
      tokens: [
        searched({ address: REAL_USDC, symbol: "USDC", name: "USD Coin" }),
        searched({ address: OTHER_USDC, symbol: "USDC", name: "United States Down Cat" }),
        searched({ address: "0x" + "5".repeat(40), symbol: "syrupUSDC", name: "syrupUSDC" }),
      ],
    });
    renderSection({
      tokens: [{ ...POPULAR[0], address: REAL_USDC }, { id: "syrup", symbol: "syrupusdc", name: "syrupUSDC", imageUrl: "", priceUsd: 1.19, changePct24h: 0, address: null }],
      heldTokens: [HELD_USDC],
      heldSymbols: ["USDC", "ETH"],
    });
    await userEvent.setup().type(box(), "usdc");
    expect(await screen.findByText("United States Down Cat")).toBeInTheDocument();
    // The held contract is nowhere on screen — not from the popular list (excluded by its registry address) nor from the provider.
    expect(screen.queryByText("USD Coin")).not.toBeInTheDocument();
    expect(screen.queryByTitle(REAL_USDC)).not.toBeInTheDocument();
    expect(screen.getAllByText("syrupUSDC").length).toBeGreaterThan(0);
    expect(screen.getByTitle(OTHER_USDC)).toBeInTheDocument();
  });

  it("popular entries WITH a registry contract are excluded by address, not symbol (a held look-alike symbol does not hide the real token)", () => {
    renderSection({
      tokens: [{ ...POPULAR[0], address: REAL_USDC }],
      heldTokens: [{ address: OTHER_USDC, symbol: "USDC", name: "Look-alike" }],
      heldSymbols: ["USDC"],
    });
    expect(screen.getByText("USDC")).toBeInTheDocument(); // real USDC (different contract) stays
  });

  it("searching the exact held contract shows 'Already in your wallet' instead of the token or an empty state", async () => {
    renderSection({ heldTokens: [HELD_USDC], heldSymbols: ["USDC"] });
    await userEvent.setup().type(box(), REAL_USDC);
    const note = await screen.findByTestId("already-held-note");
    expect(note).toHaveTextContent("USDC");
    expect(note).toHaveTextContent("Already in your wallet");
    expect(screen.queryByText(/No Base tokens found/)).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(searchMock).not.toHaveBeenCalled();
  });

  it("held-contract matching is case-insensitive", async () => {
    renderSection({ heldTokens: [{ ...HELD_USDC, address: REAL_USDC.toLowerCase() }] });
    await userEvent.setup().type(box(), REAL_USDC);
    expect(await screen.findByTestId("already-held-note")).toBeInTheDocument();
  });

  it("excludes a search result whose contract address is held", async () => {
    searchMock.mockResolvedValue({ ok: true, tokens: [searched({ address: REAL_USDC, symbol: "USDC", name: "Real USD Coin" })] });
    renderSection({ tokens: [], heldTokens: [HELD_USDC], heldSymbols: ["USDC"] });
    await userEvent.setup().type(box(), "usdc");
    expect(await screen.findByText(/No Base tokens found/)).toBeInTheDocument();
    expect(screen.queryByText("Real USD Coin")).not.toBeInTheDocument();
  });

  it("de-duplicates a search result that is the same token as a popular-list match", async () => {
    searchMock.mockResolvedValue({ ok: true, tokens: [searched({ address: "0xaero", symbol: "AERO", name: "Aerodrome" })] });
    renderSection();
    await userEvent.setup().type(box(), "aero");
    await screen.findAllByText("AERO");
    await waitFor(() => expect(searchMock).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });
});

describe("AvailableTokensSection — native ETH", () => {
  it.each(["ETH", "Ethereum", "eth", "ETHEREUM", "  eTh  "])("'%s' shows the native-asset note instead of an empty state", async (text) => {
    renderSection();
    await userEvent.setup().type(box(), text);
    const note = await screen.findByTestId("native-eth-note");
    expect(note).toHaveTextContent("Ethereum");
    expect(note).toHaveTextContent("Native asset on Base");
    expect(note).toHaveTextContent("Already shown above under Native Asset");
    expect(screen.queryByText(/No Base tokens found/)).not.toBeInTheDocument();
  });

  it("does not present ETH as a second holding or add any ERC-20 contract to the note", async () => {
    renderSection();
    await userEvent.setup().type(box(), "eth");
    const note = await screen.findByTestId("native-eth-note");
    expect(note).not.toHaveTextContent(/0x/);
  });

  it("without a connected wallet it does not claim the balance is shown above", async () => {
    renderSection({ isConnected: false });
    await userEvent.setup().type(box(), "ethereum");
    const note = await screen.findByTestId("native-eth-note");
    expect(note).toHaveTextContent("Connect a wallet to see your balance");
    expect(note).not.toHaveTextContent("Already shown above");
  });

  it("other tokens containing 'eth' still appear alongside the note", async () => {
    renderSection({ tokens: [...POPULAR, { id: "weeth", symbol: "weeth", name: "Wrapped eETH", imageUrl: "", priceUsd: 2900, changePct24h: 0.4, address: null }] });
    await userEvent.setup().type(box(), "eth");
    expect(await screen.findByTestId("native-eth-note")).toBeInTheDocument();
    expect(screen.getAllByText("WEETH").length).toBeGreaterThan(0);
  });
});

describe("AvailableTokensSection — token identity (no inferred trust)", () => {
  it("shows project name and 'Verified in Base Radar' ONLY when the result carries a registry match", async () => {
    searchMock.mockResolvedValue({
      ok: true,
      tokens: [
        searched({ address: HYDX, symbol: "HYDX", name: "Hydrex", project: { name: "Hydrex", verification: "verified" } }),
        searched({ address: OTHER_USDC, symbol: "HYDXX", name: "Hydrex Lookalike" }),
      ],
    });
    renderSection();
    await userEvent.setup().type(box(), "hydrex");
    expect(await screen.findByText("Verified in Base Radar")).toBeInTheDocument();
    expect(screen.getAllByText(/Verified/)).toHaveLength(1);
    expect(screen.getAllByText(/Project:/)).toHaveLength(1);
  });

  it("a community-status registry match shows the project name but NO verified claim", async () => {
    searchMock.mockResolvedValue({ ok: true, tokens: [searched({ project: { name: "Hydrex", verification: "community" } })] });
    renderSection();
    await userEvent.setup().type(box(), "hydrex");
    expect(await screen.findByText("Hydrex", { selector: "span.text-radar-light-text, span.dark\\:text-radar-white" })).toBeInTheDocument();
    expect(screen.queryByText(/Verified/)).not.toBeInTheDocument();
  });

  it("every search card shows symbol, name, Base badge, price and the contract address (identity), with no verification text by default", async () => {
    searchMock.mockResolvedValue({ ok: true, tokens: [searched()] });
    renderSection();
    await userEvent.setup().type(box(), "hydrex");
    await screen.findByText("Hydrex");
    expect(screen.getByText("Base")).toBeInTheDocument();
    expect(screen.getByTitle(HYDX)).toBeInTheDocument();
    expect(screen.queryByText(/Verified|Flagged/)).not.toBeInTheDocument();
  });

  it("Base Radar's own token (BRDR) is found by symbol AND project name when the provider returns it — nothing is hardcoded", async () => {
    const BRDR = "0x" + "b".repeat(40);
    searchMock.mockResolvedValue({ ok: true, tokens: [searched({ address: BRDR, symbol: "BRDR", name: "Base Radar", priceUsd: 0.0123, changePct24h: 4.2 })] });
    const user = userEvent.setup();
    renderSection();
    await user.type(box(), "BRDR");
    expect(await screen.findByText("Base Radar")).toBeInTheDocument();
    expect(searchMock).toHaveBeenLastCalledWith("BRDR");
    await user.clear(box());
    await user.type(box(), "Base Radar");
    await waitFor(() => expect(searchMock).toHaveBeenLastCalledWith("Base Radar"));
    expect(await screen.findByText("Base Radar")).toBeInTheDocument();
    expect(screen.getByTitle(BRDR)).toBeInTheDocument();
    expect(screen.getByText("+4.2%")).toBeInTheDocument();
  });

  it("when the provider has no BRDR, the honest empty state shows — no fabricated result", async () => {
    renderSection();
    await userEvent.setup().type(box(), "BRDR");
    expect(await screen.findByText(/No Base tokens found for/)).toHaveTextContent("BRDR");
  });
});
