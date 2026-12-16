"use client";

import { ArrowRightLeft } from "lucide-react";

import { cn } from "@/lib/utils";
import { GLASS_CARD_SURFACE } from "@/components/ui/glassStyles";
import { EmptyState } from "@/components/ui/EmptyState";

/**
 * My Radar IA simplification (Phase 1) — Swap navigation/section structure
 * only, per the Product Owner's explicit scope: no quote provider has been
 * chosen (WR-4, audit §6/§7/§18), so this deliberately shows zero numbers —
 * no fake quotes, no invented DEX routes, no made-up fees or gas estimates.
 * A real "coming next" state only. Replace this component's contents
 * (never its route) once WR-4 is implemented.
 */
export function WalletSwapPlaceholder() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-radar-light-text dark:text-radar-white">Swap</h1>
        <p className="text-sm text-radar-light-muted dark:text-radar-muted">Find the best route to swap your Base holdings.</p>
      </div>

      <div className={cn("flex flex-col gap-5 p-6", GLASS_CARD_SURFACE)}>
        <EmptyState
          icon={ArrowRightLeft}
          title="Swap intelligence is coming next"
          description="Base Radar will soon compare real swap routes across Base — expected receive amount, gas, price impact, and effective cost — side by side, so you can see the best value, not just the lowest advertised fee. No route or quote provider is connected yet."
          className="py-12"
        />
      </div>
    </div>
  );
}
