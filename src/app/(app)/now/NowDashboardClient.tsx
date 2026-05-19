"use client";

/**
 * NowDashboardClient — client root for /now.
 *
 * Wraps the entire dashboard surface in <CursorProvider> + <DashboardPreferencesProvider>
 * so all cards subscribe to ONE shared prefs state — hiding/revealing a card
 * propagates instantly without a page reload.
 *
 * Layout uses flex-wrap with `flex: 1 1 calc(50% - 16px)` so visible cards
 * naturally reflow when one is hidden: a single visible card spans full width,
 * two share a row 50/50, three render 2 + 1-spanning-100%, four render 2x2.
 */

import { CursorProvider, useCursor } from "./CursorContext";
import { DashboardPreferencesProvider } from "./DashboardPreferencesContext";
import { useDashboardPrefs } from "./DashboardPreferencesContext";
import { ReservedPersonalSlot } from "@/components/now/ReservedPersonalSlot";
import { ScrubberHeader } from "@/components/now/ScrubberHeader";
import { SkyNowCard } from "@/components/now/SkyNowCard";
import { ActiveAspectsCard } from "@/components/now/ActiveAspectsCard";
import { LunationCycleCard } from "@/components/now/LunationCycleCard";
import { UpcomingMarkersCard } from "@/components/now/UpcomingMarkersCard";
import { TransitChartCard } from "@/components/now/TransitChartCard";
import { AddCardButton } from "@/components/now/AddCardButton";
import type { CardId, DashboardPreferences } from "@/hooks/useDashboardPreferences";
import type { ReactNode } from "react";

type TickSpeed = "1h" | "1d" | "1w";

type Props = {
  /** Server-rendered initial cursor (ISO UTC) — keeps SSR and hydration in lockstep. */
  initialCursorUTC: string;
  // Profile shape is loose because Phase 9 fields may be absent until
  // the schema migration lands — see page.tsx try/catch fallback.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  initialProfile: any | null;
};

/**
 * Single-card grid slot — only renders when the card isn't in `prefs.hidden`.
 * Reads from the shared prefs context so hide/show propagates without reload.
 */
function CardSlot({
  cardId,
  testId,
  children,
}: {
  cardId: CardId;
  testId: string;
  children: ReactNode;
}) {
  const { prefs } = useDashboardPrefs();
  const { cursorUTC } = useCursor();
  if ((prefs.hidden ?? []).includes(cardId)) return null;
  // flex-basis 50% (minus half-gap) with flex-grow=1: single visible card
  // spans full row, two split 50/50, three render 2 + 1-spanning, four 2x2.
  return (
    <div
      data-testid={testId}
      data-moment-utc={cursorUTC}
      style={{ flex: "1 1 calc(50% - 16px)", minWidth: 320 }}
    >
      {children}
    </div>
  );
}

function CardGrid({ initialProfile }: { initialProfile: Props["initialProfile"] }) {
  return (
    <div
      className="px-8 pt-8 pb-8"
      style={{ display: "flex", flexWrap: "wrap", gap: "32px" }}
    >
      <CardSlot cardId="sky-now" testId="card-sky-now">
        <SkyNowCard />
      </CardSlot>
      <CardSlot cardId="lunation-cycle" testId="card-lunation">
        <LunationCycleCard />
      </CardSlot>
      <CardSlot cardId="active-aspects" testId="card-active-aspects">
        <ActiveAspectsCard
          defaultOrb={initialProfile?.defaultOrb}
          defaultMinors={initialProfile?.defaultMinorAspects}
        />
      </CardSlot>
      <CardSlot cardId="upcoming-markers" testId="card-upcoming-markers">
        <UpcomingMarkersCard />
      </CardSlot>
    </div>
  );
}

export function NowDashboardClient({ initialProfile, initialCursorUTC }: Props) {
  const tickSpeed: TickSpeed = (initialProfile?.animationTickSpeed ??
    "1d") as TickSpeed;
  // Server-prime the prefs so all cards see the saved state on first paint.
  const initialPrefs = (initialProfile?.dashboardPreferences ?? undefined) as
    | DashboardPreferences
    | undefined;

  return (
    <CursorProvider initialTickSpeed={tickSpeed} initialCursorUTC={initialCursorUTC}>
      <DashboardPreferencesProvider initial={initialPrefs}>
        <ScrubberHeader />
        <div className="px-8 pt-12">
          <TransitChartCard />
        </div>
        <CardGrid initialProfile={initialProfile} />
        <div className="px-8">
          <ReservedPersonalSlot />
        </div>
        <AddCardButton />
      </DashboardPreferencesProvider>
    </CursorProvider>
  );
}
