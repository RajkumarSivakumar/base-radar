"use client";

import { useMemo, useState } from "react";

import { useWalletAnalytics } from "@/lib/hooks/useWalletAnalytics";
import { WalletDataProvider, useWalletData } from "@/components/wallet/WalletDataProvider";
import { buildHeldProjectLinks } from "@/lib/portfolio-intelligence/projectLinks";
import { HeldProjectsIntelligenceSection } from "@/components/wallet/HeldProjectsIntelligenceSection";
import { usePortfolioMonitoring } from "@/lib/hooks/usePortfolioMonitoring";
import { PortfolioMonitoringSection } from "@/components/wallet/PortfolioMonitoringSection";
import type { LiveProject } from "@/lib/projects/types";
import type { WhaleEvent } from "@/lib/whale/types";
import type { SmartCollectionResult } from "@/lib/smart-collections/types";
import {
  AISummarySection,
  AllocationAnalysisSection,
  ExecutiveSummarySection,
  OpportunitiesSection,
  PortfolioHealthSection,
  PortfolioQualitySection,
  RecommendationsSection,
  RiskAnalysisSection,
  ScoreContributorsSection,
} from "@/components/wallet/WalletIntelligenceSections";
import { AutomationStatusSection, RecentWalletEventsSection } from "@/components/wallet/WalletAutomationSections";
import {
  AllocationChangesSection,
  AnalyticsHighlightsCard,
  AnalyticsSummarySection,
  AnalyticsTimelineSection,
  AnalyticsWindowSelector,
  BiggestChangeSection,
  PersonalBestsSection,
  PortfolioEvolutionSection,
  PortfolioMilestonesSection,
  PortfolioStabilitySection,
  PortfolioTrendsSection,
  RecoveryAnalysisSection,
  TrendCorrelationSection,
} from "@/components/wallet/WalletAnalyticsSections";
import { HistoricalPortfolioSection } from "@/components/wallet/WalletHistorySections";
import { WalletAIChatPanel, type AIChatWalletStatus } from "@/components/wallet/WalletAIChatPanel";
import { useAIChat } from "@/lib/hooks/useAIChat";
import { WalletRelatedActivityPanel } from "@/components/wallet/WalletRelatedActivityPanel";
import type { AnalyticsWindow } from "@/lib/wallet-analytics/types";
import type { ConversationInput } from "@/lib/ai-chat/types";
import { EmptyState } from "@/components/ui/EmptyState";
import { Sparkles } from "lucide-react";

type WalletInsightsContentProps = {
  liveProjects: LiveProject[];
  whaleEvents: WhaleEvent[];
  serverCollections: SmartCollectionResult[];
};

/**
 * My Radar IA simplification (Phase 1) — every section that used to render
 * directly on `/dashboard/wallet` (Portfolio Health, Risk, Allocation,
 * Opportunities, Recommendations, Score Contributors, Portfolio Quality, AI
 * Summary, Executive Summary, Held Project Intelligence, Automation Status,
 * Recent Wallet Events, Portfolio Monitoring, Analytics + Trends/Evolution/
 * Stability/Correlation/Milestones/Personal Bests/Recovery/Allocation
 * Changes/Timeline, Historical Portfolio, Related Activity, AI Chat), moved
 * here verbatim — same components, same props, same composition order,
 * same `<WalletDataProvider>` mount. Per the audit's explicit instruction,
 * none of these components' internal logic is touched; this file only
 * changes WHERE they're composed (`/dashboard/wallet/insights` instead of
 * `/dashboard/wallet`), not what they do.
 */
export function WalletInsightsContent(props: WalletInsightsContentProps) {
  return (
    <WalletDataProvider>
      <WalletInsightsBody {...props} />
    </WalletDataProvider>
  );
}

function WalletInsightsBody({ liveProjects, whaleEvents, serverCollections }: WalletInsightsContentProps) {
  const { isConnected, portfolio, intelligence, ai, automation, walletHistory, crossFeature, digest, story, analytics: canonicalAnalytics, report30d } = useWalletData();
  const { assets, loading, error } = portfolio;

  const heldProjectLinks = useMemo(() => buildHeldProjectLinks(assets, liveProjects, serverCollections), [assets, liveProjects, serverCollections]);
  const holdingsStatus: "loading" | "error" | "ready" = loading ? "loading" : error ? "error" : "ready";
  const monitoring = usePortfolioMonitoring(heldProjectLinks, whaleEvents, holdingsStatus);

  const [analyticsWindow, setAnalyticsWindow] = useState<AnalyticsWindow>("all");
  const { analytics } = useWalletAnalytics(analyticsWindow);

  const chatInput: ConversationInput = useMemo(
    () => ({
      intelligence,
      ai,
      analytics: canonicalAnalytics,
      history: walletHistory.history,
      automationEvents: automation.events,
      automationResults: automation.results,
      automationDiff: automation.diff,
      monthlyReport: report30d,
    }),
    [intelligence, ai, canonicalAnalytics, walletHistory.history, automation.events, automation.results, automation.diff, report30d]
  );
  const chat = useAIChat(chatInput);

  const chatWalletStatus: AIChatWalletStatus = !isConnected
    ? { kind: "disconnected" }
    : loading
      ? { kind: "loading" }
      : error
        ? { kind: "error", message: error }
        : assets.length === 0
          ? { kind: "no-holdings" }
          : { kind: "ready" };

  if (!isConnected) {
    return (
      <EmptyState
        icon={Sparkles}
        title="No wallet connected"
        description="Connect your wallet on the Wallet tab to see portfolio health, risk, allocation, analytics, history, and AI insights."
        className="py-12"
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-radar-light-text dark:text-radar-white">Insights</h1>
        <p className="text-sm text-radar-light-muted dark:text-radar-muted">
          Portfolio health, risk, allocation, analytics, history, and AI intelligence for your connected wallet.
        </p>
      </div>

      {intelligence && ai && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <PortfolioHealthSection intelligence={intelligence} />
          <ExecutiveSummarySection ai={ai} />
          <ScoreContributorsSection intelligence={intelligence} />
          <AISummarySection ai={ai} />
          <PortfolioQualitySection intelligence={intelligence} />
          <RiskAnalysisSection intelligence={intelligence} />
          <AllocationAnalysisSection intelligence={intelligence} />
          <OpportunitiesSection intelligence={intelligence} />
          <RecommendationsSection intelligence={intelligence} />
          <HeldProjectsIntelligenceSection links={heldProjectLinks} className="lg:col-span-2" />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <AutomationStatusSection automation={automation} />
        <RecentWalletEventsSection automation={automation} crossFeature={crossFeature} ai={ai} analytics={analytics} onAskQuestion={chat.ask} />
        <PortfolioMonitoringSection monitoring={monitoring} className="lg:col-span-2" />
      </div>

      <AnalyticsHighlightsCard analytics={analytics} />

      <div className="flex flex-col gap-4">
        <AnalyticsWindowSelector window={analyticsWindow} onChange={setAnalyticsWindow} />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <PortfolioTrendsSection analytics={analytics} />
          <BiggestChangeSection analytics={analytics} />
          <PortfolioEvolutionSection analytics={analytics} />
          <AllocationChangesSection analytics={analytics} />
          <TrendCorrelationSection analytics={analytics} />
          <PortfolioStabilitySection analytics={analytics} />
          <AnalyticsSummarySection analytics={analytics} />
          <AnalyticsTimelineSection analytics={analytics} className="lg:col-span-2" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <PortfolioMilestonesSection analytics={analytics} />
        <PersonalBestsSection analytics={analytics} />
        <RecoveryAnalysisSection analytics={analytics} className="lg:col-span-2" />
      </div>

      <HistoricalPortfolioSection
        walletHistory={walletHistory}
        analytics={analytics}
        highlights={analytics.highlights}
        digest={digest}
        story={story}
        intelligence={intelligence}
        ai={ai}
        crossFeature={crossFeature}
      />

      <WalletRelatedActivityPanel crossFeature={crossFeature} />

      <WalletAIChatPanel chat={chat} walletStatus={chatWalletStatus} />
    </div>
  );
}
