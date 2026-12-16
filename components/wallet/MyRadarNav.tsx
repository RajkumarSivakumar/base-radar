"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const MY_RADAR_NAV_ITEMS = [
  { href: "/dashboard/wallet", label: "Wallet" },
  { href: "/dashboard/wallet/swap", label: "Swap" },
  { href: "/dashboard/wallet/activity", label: "Activity" },
  { href: "/dashboard/wallet/insights", label: "Insights" },
] as const;

/**
 * My Radar IA simplification (Phase 1) — the real navigation between the
 * four My Radar surfaces, matching `AdminNav.tsx`'s existing, already-proven
 * pattern exactly (plain `<Link>` + `usePathname()` active state, underline
 * tab style) rather than inventing a new nav component shape. Every
 * destination is a real route; this is plain routing, not a cosmetic
 * control — `/dashboard/wallet/swap` and `/dashboard/wallet/activity` are
 * real pages with honest "coming next" states (see their own doc comments),
 * never dead links.
 */
export function MyRadarNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="My Radar sections" className="flex gap-1 overflow-x-auto border-b border-radar-light-border dark:border-white/10">
      {MY_RADAR_NAV_ITEMS.map((item) => {
        const isActive = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-radar-primary/50",
              isActive
                ? "border-radar-primary text-radar-primary dark:border-radar-accent dark:text-radar-accent"
                : "border-transparent text-radar-light-muted hover:text-radar-light-text dark:text-radar-muted dark:hover:text-radar-white"
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
