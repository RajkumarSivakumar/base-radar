# Base Radar

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](#license)
[![Built for Base](https://img.shields.io/badge/Built%20for-Base-0052FF?logo=coinbase&logoColor=white)](https://base.org)

Base Radar is an intelligence dashboard for the Base ecosystem. It brings
on-chain activity, project data, market signals, and developer activity
together in a single, real-time view — so builders, traders, and researchers
can see what's happening on Base without piecing it together from a dozen
different tools.

## Why Base Radar?

Base Radar is an open-source intelligence platform focused entirely on the
Base ecosystem. Rather than building yet another single-purpose price
tracker, it aggregates data from multiple verified, free data providers —
network, market, and developer activity — into one cohesive, professionally
designed dashboard. The goal is a single, trustworthy pane of glass for
anyone building on, trading on, or researching Base.

## Features

- **Marketing landing page** — animated hero with live network stat cards, trust indicators, and a call to action into the dashboard.
- **Dashboard shell** — collapsible grouped sidebar navigation, topbar with breadcrumbs and network status, mobile drawer navigation, and a command palette (`⌘K` / `Ctrl K`) with quick actions, recent, and trending searches.
- **AI Intelligence Brief** — an auto-generated summary of the most notable signals across TVL, gas, whale activity, launches, and momentum.
- **Live Status Bar** — a persistent strip showing block height, gas price, ETH/BTC price, and daily transaction count.
- **KPI row** — headline stats for TVL, gas, active projects, DEX volume, AI project count, and transaction volume.
- **Widgets** — Portfolio, Market Overview, Trending Narratives, AI Projects, Whale Activity, Signals, Narrative Heatmap, Project Spotlight, Activity Feed, and Watchlist, each rendered in a consistent card with a last-updated timestamp and action menu.
- **Live data with graceful fallback** — every widget is backed by a typed mock baseline that's transparently upgraded with live data from free-tier providers whenever they respond, and each response reports whether it served `"live"` or `"mock"` data.
- **Project Registry** — a canonical, strongly-typed registry of ~20 verified Base ecosystem projects (identity, branding, socials, contracts, provider IDs) that other layers of the app can query — see [Documentation](#documentation) below.
- **Alert Engine & AI Intelligence** — real, provider-backed alerts (GitHub, Snapshot, CoinGecko, DefiLlama, Blockscout) for your Watchlist, plus a deterministic, rule-based "AI Intelligence" layer that groups a project's alerts into one scored, narrative-classified read (Growth, Decline, Security Risk, Accumulation, Development, Governance, Stable) with a confidence level and the contributing signals — no external AI API involved. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#alert-engine--ai-intelligence).
- **AI Daily Intelligence Brief** — a searchable, filterable executive summary (`/dashboard/brief`, plus a compact Dashboard widget) built entirely from the AI Intelligence layer's own output: a headline, Market Summary, Top Opportunities, Security/Governance/Development/TVL Highlights, Emerging Narratives, and Recommendations — deterministic template prose, no external AI API. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#daily-brief).
- **Portfolio Intelligence** — a searchable, filterable per-Watchlist read (`/dashboard/portfolio`, plus a compact Dashboard widget): overall health, top performers, projects needing attention, security risks, governance watch, development momentum, dominant narratives, and recommendations — built entirely from the Watchlist, AI Intelligence, and Daily Brief layers' own output, no new scoring or narrative logic. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#portfolio-intelligence).
- **Intelligence Timeline** — a searchable, filterable, chronological activity feed (`/dashboard/timeline`, plus a compact Dashboard "Recent Activity" widget): a merge point across Intelligence Alerts, Daily Brief, and Portfolio Intelligence output into one time-ordered feed of 10 event types, grouped into Today/Yesterday/Earlier — no new scoring or narrative logic, no provider calls. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#intelligence-timeline).
- **Notification System** — a GitHub/Linear/Slack-style unified notification system (Topbar bell + drawer, a compact Dashboard widget, and `/dashboard/notifications`) built entirely from the Intelligence Timeline's own output: each notification carries a priority (Critical/High/Medium/Low), an icon, and a read/unread state. Read state and per-type preferences (`/dashboard/settings/notifications`) both persist locally and survive a refresh — no remote persistence, no browser/push/email notifications. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#notification-system).
- **Automation System** — a GitHub Actions/Linear Workflow-style rule engine (`/dashboard/automation`, plus a compact Dashboard widget and a Sidebar nav entry) built entirely from the Notification System's own output: five default rules evaluate real notifications into `AutomationResult`s naming the rule, trigger, action, and affected project. Rule enable/disable state and a master on/off switch (`/dashboard/settings/automation`) both persist locally. Actions are data only — no email, no push, no webhooks. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#automation-system).
- **Global Search & Command Palette** — a Topbar trigger (⌘K / Ctrl+K) plus a searchable Dialog spanning both a static command registry and every existing data source (Projects, Intelligence Timeline, Notifications, Automation, Portfolio Intelligence, Daily Brief), scored so the best match wins regardless of source. Recent Searches, search history, and the keyboard shortcut are all configurable at `/dashboard/settings/search` and persist locally. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#global-search--command-palette).
- **Personalization & Advanced Watchlists** — multiple named, user-organized project collections (`/dashboard/watchlists`) distinct from the single flat Watchlist: create, rename, pin, reorder, and duplicate as many watchlists as you like, each with its own icon, color, and project membership. One watchlist can be marked active, scoping the Dashboard, Timeline, Notifications, Automation, Portfolio Intelligence, and Daily Brief to it, and giving Global Search a tie-breaking nudge toward its projects — never hiding anything. Every behavior is a togglable preference at `/dashboard/settings/personalization` (Dashboard filtering, Search prioritization, remembering the active watchlist, showing the Topbar selector), and watchlists themselves can be exported to a JSON file and imported back — additively, never overwriting what's already there. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#personalization--advanced-watchlists).
- **Account Layer** — a local-only account/profile foundation (Topbar account menu, `/dashboard`): a "Guest User" default account is created automatically on first launch, fully editable (Display Name, Username, Avatar, optional Email), with everything continuing to work fully offline. Storage is versioned and recovers gracefully from missing, corrupted, or older-version records, and never touches Personalization or Watchlist data. A dedicated migration runner and a separate structural-validation pass (duplicate ids, corrupted timestamps, invalid types) back the storage layer, plus import-readiness validation ahead of a future "Import Account" action. No authentication provider, no OAuth, no backend yet. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#account-layer).
- **Sync Layer** — an offline-first synchronization foundation (Topbar Sync Status Indicator, Account Menu's Cloud Sync item): a queued, versioned, locally-persisted operation model prepared for three future entities (Watchlists, Preferences, Account), real browser online/offline detection with no polling or retry loop, and a sync-attempt engine that can never fabricate a success for work that was never actually sent anywhere. A Sync Adapter Layer (`lib/sync/adapters/`) keeps the queue entirely ignorant of entity-specific shapes — each entity owns its own serialize/deserialize/merge/validate logic, and only ever hands the queue a generic operation. A Connector Layer (`lib/sync/connectors/`) similarly keeps the Sync Engine ignorant of *how* data ever reaches a backend — it only ever calls a generic `SyncConnector`, never `localStorage`/Supabase/Firebase/REST/GraphQL/WebSockets directly; `LocalConnector` is today's only registered connector, and a `MockConnector` exists for future automated testing. A Backend Service Abstraction Layer (`lib/backend/`) sits one level further down: four narrow, interface-only contracts (Account/Sync/Storage/Health) that any real backend would implement, tracked by a `BackendRegistry`; `localBackend` is today's only registered backend, wiring those contracts to the Account Layer and Connector Layer code that already runs. Versioned migrations, structural diagnostic validation, and a Diagnostics dialog (queue size, storage/migration health, conflict count) round out the production-readiness pass. No backend, no authentication, no real synchronization yet — this only gives future Cloud Sync a proper home. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#sync-layer).
- **Light/dark theme** — a premium theme system (via `next-themes`) with smooth transition animations, toggleable from the sidebar.
- **Unified navigation** — the landing page and dashboard share consistent navigation, with the hero, navbar, and sidebar all linking into `/dashboard`.

## Screenshots

| Landing Page | Dashboard |
| --- | --- |
| _Screenshot coming soon_ | _Screenshot coming soon_ |

| Projects Explorer (Coming Soon) | AI Research (Coming Soon) |
| --- | --- |
| _Not yet implemented_ | _Not yet implemented_ |

<!-- ![Landing page](./docs/screenshots/landing.png) -->
<!-- ![Dashboard](./docs/screenshots/dashboard.png) -->
<!-- ![Projects Explorer](./docs/screenshots/projects-explorer.png) -->
<!-- ![AI Research](./docs/screenshots/ai-research.png) -->

## Project Status

**✅ Active Development**

| | |
| --- | --- |
| **Completed Through** | Milestone 4 — Project Registry |
| **Next Milestone** | Milestone 5 — Provider Layer (not yet started) |
| **Version** | `0.1.0` |

Base Radar is under active development and follows a milestone-based
roadmap. See [docs/ROADMAP.md](docs/ROADMAP.md) for the full milestone
breakdown and [docs/CHANGELOG.md](docs/CHANGELOG.md) for what's shipped so
far.

## Tech Stack

- [Next.js](https://nextjs.org) — App Router, React Server Components
- [TypeScript](https://www.typescriptlang.org) — strict mode
- [Tailwind CSS](https://tailwindcss.com) — utility-first styling
- [Framer Motion](https://www.framer.com/motion/) — animation
- [Base UI](https://base-ui.com) — unstyled, accessible component primitives
- [next-themes](https://github.com/pacocoursey/next-themes) — light/dark theme management

Also in use: React 19, TanStack Query and Table, Recharts, Lucide icons, and Sonner for toasts.

## Project Structure

```
app/                  Next.js App Router routes (landing page, dashboard)
components/
  landing/            Hero and landing-page-only components
  layout/              Shared navbar/footer
  dashboard/           Sidebar, topbar, widgets, and dashboard layout
  ui/                  Reusable primitives (cards, buttons, tooltips, etc.)
constants/             Static site and dashboard configuration/content
data/projects/         Canonical Project Registry (schema, enums, seed data, helpers)
lib/
  data/                Live data types, providers, and the aggregation layer
  hooks/               Shared React hooks
docs/                  Project documentation
public/                Static assets
```

## Data Sources

Base Radar prioritizes verified, open-source, and free APIs whenever
possible. The dashboard's data layer (`lib/data`) already integrates with
each provider below — every call degrades gracefully to typed mock data if
a provider is slow or unavailable, so a widget never breaks, but may not
always be showing live data.

| Provider | Used for |
| --- | --- |
| [CoinGecko](https://www.coingecko.com/en/api/documentation) | Base ecosystem market data, major asset prices, AI-project screening |
| [DexScreener](https://docs.dexscreener.com/api/reference) | Trending pairs, momentum/new-listing signals, swap activity |
| [DefiLlama](https://defillama.com/docs/api) | Base chain TVL, stablecoin market cap, protocol rankings |
| [Blockscout](https://docs.blockscout.com/devs/apis/rest) | Chain stats, recently verified contracts |
| [Base RPC](https://docs.base.org/base-chain/tools/node-providers) | Live network status — gas price, block height, TPS |
| [GitHub](https://docs.github.com/en/rest) | Repository stats and release activity for known Base protocols |

Not every provider is used by every widget, and integrations vary in depth —
some fields (like wallet balances and whale-transfer indexing) are not
available through free tiers and remain mock data by design until a suitable
provider is integrated.

## Getting Started

### Installation

```bash
npm install
```

### Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the landing page, and [http://localhost:3000/dashboard](http://localhost:3000/dashboard) for the dashboard.

### Other scripts

```bash
npm run build   # production build
npm run start   # run the production build
npm run lint     # run ESLint
```

## Documentation

All project documentation lives in [`/docs`](docs):

See [docs/README.md](docs/README.md) for the full documentation index with a
description of every file. Highlights:

| Document | Description |
| --- | --- |
| [Architecture](docs/ARCHITECTURE.md) | System layers, data flow, dashboard architecture |
| [Design System](docs/DESIGN_SYSTEM.md) | Typography, color, components, accessibility |
| [API](docs/API.md) | Internal function reference and provider details |
| [Project Registry](docs/PROJECT_REGISTRY.md) | Schema, conventions, and how to add a project |
| [Product Vision](docs/PRODUCT_VISION.md) | Mission, target users, product pillars |
| [Roadmap](docs/ROADMAP.md) | Completed and planned milestones |
| [Changelog](docs/CHANGELOG.md) | Release history |

## Roadmap

See [docs/MASTER_ROADMAP.md](docs/MASTER_ROADMAP.md) for the canonical,
numbered engineering roadmap — completed milestones, the current milestone,
planned and future work, and deferred ideas, all in one place. (The
milestone summary previously here, and [docs/ROADMAP.md](docs/ROADMAP.md)
itself, both predate the work described there and are superseded by it.)
See [docs/CHANGELOG.md](docs/CHANGELOG.md) for release-by-release history —
this README doesn't duplicate that detail.

## Contributing

1. Fork the repository and create a feature branch.
2. Make your changes, following the existing code style and conventions.
3. Before opening a pull request, make sure the project builds cleanly:
   ```bash
   npx tsc --noEmit
   npm run lint
   npm run build
   ```
4. Open a pull request describing what changed and why.

## Community

These are the official Base Radar community channels — the same links
surfaced in the app's footer and dashboard sidebar:

- [GitHub](https://github.com/RajkumarSivakumar/base-radar) — source code, issues, and pull requests
- [X (Twitter)](https://x.com/TheBaseRadar) — announcements and updates
- [Discord](https://discord.gg/yRBnkhjCd6) — community discussion and support
- [Telegram](https://t.me/+3yysanqJlDE1Y2Y1) — community chat
- [Linktree](https://linktr.ee/thebaseradarofficial) — all official links in one place

## License

MIT — see [LICENSE](LICENSE).
