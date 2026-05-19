"use client";

/**
 * CardSettingsPopover — DASH-09 (Phase 11-15).
 *
 * Per-card settings UI dispatched on `cardId`. Every popover renders the
 * card's heading at the top and a `Hide this card` row at the BOTTOM
 * separated by a horizontal divider. The hide row exists in EVERY branch
 * (including Lunation Cycle which has no per-card settings beyond Hide).
 *
 * Per-card schema (locked in plan 11-15 `<interfaces>`):
 *   - sky-now:          7 planet checkboxes (Sun..Saturn)
 *   - active-aspects:   orb slider (1°..12°, step 0.5) + minor-aspect toggle
 *   - upcoming-markers: horizon slider (7..90 days) + 4 marker-type checkboxes
 *   - lunation:         no settings body — just hide
 *
 * Settings persist via `useDashboardPreferences().persist({ ...prefs, cardConfigs:
 * { ...prefs.cardConfigs, [cardId]: nextCardSettings } })`. Hide builds
 * `next.hidden = [...prev, cardId]` (deduped).
 *
 * NOTE: Radix Popover handles its own close/focus-restore semantics. The
 * outer Popover from CardSettingsButton owns open state — this child has no
 * `onClose` prop because the button is the controller. Hide-row click
 * persists the new state; the popover closes on outside-click after the
 * card itself unmounts (it's hidden — see card early-return).
 */

import { EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDashboardPrefs } from "@/app/(app)/now/DashboardPreferencesContext";
import type {
  CardId,
  DashboardPreferences,
} from "@/hooks/useDashboardPreferences";

type Props = {
  cardId: CardId;
};

const HEADINGS: Record<CardId, string> = {
  "sky-now": "Sky Now settings",
  "lunation-cycle": "Lunation Cycle settings",
  "active-aspects": "Active Aspects settings",
  "upcoming-markers": "Upcoming Markers settings",
};

const ALL_PLANETS = [
  "Sun",
  "Moon",
  "Mercury",
  "Venus",
  "Mars",
  "Jupiter",
  "Saturn",
] as const;

const MARKER_TYPES = [
  { value: "ingress" as const, label: "Ingresses" },
  { value: "station" as const, label: "Stations" },
  { value: "eclipse" as const, label: "Eclipses" },
  { value: "aspect" as const, label: "Major aspects" },
];

export function CardSettingsPopover({ cardId }: Props) {
  const { prefs, persist } = useDashboardPrefs();

  // Hide handler — same in every branch. Builds `next.hidden` deduped.
  const hide = () => {
    const currentHidden = prefs.hidden ?? [];
    if (currentHidden.includes(cardId)) return;
    void persist({ ...prefs, hidden: [...currentHidden, cardId] });
  };

  // Persist a partial card-settings update by deep-merging into prefs.cardConfigs.
  const updateCardSettings = <K extends keyof NonNullable<DashboardPreferences["cardConfigs"]>>(
    key: K,
    value: NonNullable<NonNullable<DashboardPreferences["cardConfigs"]>[K]>,
  ) => {
    const next: DashboardPreferences = {
      ...prefs,
      cardConfigs: {
        ...(prefs.cardConfigs ?? {}),
        [key]: value,
      },
    };
    void persist(next);
  };

  return (
    <div>
      <h3 className="text-xs font-bold uppercase tracking-wider mb-3">
        {HEADINGS[cardId]}
      </h3>

      {cardId === "sky-now" && <SkyNowSettings prefs={prefs} onUpdate={updateCardSettings} />}
      {cardId === "active-aspects" && (
        <ActiveAspectsSettings prefs={prefs} onUpdate={updateCardSettings} />
      )}
      {cardId === "upcoming-markers" && (
        <UpcomingMarkersSettings prefs={prefs} onUpdate={updateCardSettings} />
      )}
      {/* Lunation Cycle has no per-card settings body — heading + divider + Hide only. */}

      {/* Divider before the LAST item — present in EVERY branch. */}
      <div className="border-t-2 border-border-black my-2" />

      {/* LAST item — `Hide this card` row. Locked copy from UI-SPEC. */}
      <Button
        variant="ghost"
        size="sm"
        className="w-full justify-start gap-2"
        onClick={hide}
      >
        <EyeOff className="size-4" />
        Hide this card
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Per-card settings bodies
// ---------------------------------------------------------------------------

function SkyNowSettings({
  prefs,
  onUpdate,
}: {
  prefs: DashboardPreferences;
  onUpdate: <K extends keyof NonNullable<DashboardPreferences["cardConfigs"]>>(
    key: K,
    value: NonNullable<NonNullable<DashboardPreferences["cardConfigs"]>[K]>,
  ) => void;
}) {
  const selected = prefs.cardConfigs?.["sky-now"]?.planets ?? [...ALL_PLANETS];
  const togglePlanet = (planet: string) => {
    const next = selected.includes(planet)
      ? selected.filter((p) => p !== planet)
      : [...selected, planet];
    onUpdate("sky-now", { planets: next });
  };

  return (
    <div className="flex flex-col gap-1 mb-2">
      {ALL_PLANETS.map((planet) => (
        <label key={planet} className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={selected.includes(planet)}
            onChange={() => togglePlanet(planet)}
          />
          {planet}
        </label>
      ))}
    </div>
  );
}

function ActiveAspectsSettings({
  prefs,
  onUpdate,
}: {
  prefs: DashboardPreferences;
  onUpdate: <K extends keyof NonNullable<DashboardPreferences["cardConfigs"]>>(
    key: K,
    value: NonNullable<NonNullable<DashboardPreferences["cardConfigs"]>[K]>,
  ) => void;
}) {
  const orb = prefs.cardConfigs?.["active-aspects"]?.orb ?? 6;
  const includeMinors =
    prefs.cardConfigs?.["active-aspects"]?.includeMinors ?? false;

  return (
    <div className="flex flex-col gap-3 mb-2">
      <div className="flex flex-col gap-1">
        <label htmlFor="orb-slider" className="text-xs font-bold uppercase">
          Orb: {orb}°
        </label>
        <input
          id="orb-slider"
          type="range"
          min={1}
          max={12}
          step={0.5}
          value={orb}
          onChange={(e) =>
            onUpdate("active-aspects", {
              orb: Number(e.target.value),
              includeMinors,
            })
          }
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          id="minors"
          type="checkbox"
          checked={includeMinors}
          onChange={(e) =>
            onUpdate("active-aspects", {
              orb,
              includeMinors: e.target.checked,
            })
          }
        />
        Include minor aspects
      </label>
    </div>
  );
}

function UpcomingMarkersSettings({
  prefs,
  onUpdate,
}: {
  prefs: DashboardPreferences;
  onUpdate: <K extends keyof NonNullable<DashboardPreferences["cardConfigs"]>>(
    key: K,
    value: NonNullable<NonNullable<DashboardPreferences["cardConfigs"]>[K]>,
  ) => void;
}) {
  const horizonDays = prefs.cardConfigs?.["upcoming-markers"]?.horizonDays ?? 30;
  const markerTypes =
    prefs.cardConfigs?.["upcoming-markers"]?.markerTypes ??
    (["ingress", "station", "eclipse", "aspect"] as const);

  const toggleType = (
    type: "ingress" | "station" | "eclipse" | "aspect",
  ) => {
    const next = markerTypes.includes(type)
      ? markerTypes.filter((t) => t !== type)
      : [...markerTypes, type];
    onUpdate("upcoming-markers", { horizonDays, markerTypes: next });
  };

  return (
    <div className="flex flex-col gap-3 mb-2">
      <div className="flex flex-col gap-1">
        <label
          htmlFor="horizon-slider"
          className="text-xs font-bold uppercase"
        >
          Horizon: {horizonDays} days
        </label>
        <input
          id="horizon-slider"
          type="range"
          min={7}
          max={90}
          step={1}
          value={horizonDays}
          onChange={(e) =>
            onUpdate("upcoming-markers", {
              horizonDays: Number(e.target.value),
              markerTypes: [...markerTypes],
            })
          }
        />
      </div>
      <div className="flex flex-col gap-1">
        {MARKER_TYPES.map((mt) => (
          <label key={mt.value} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={markerTypes.includes(mt.value)}
              onChange={() => toggleType(mt.value)}
            />
            {mt.label}
          </label>
        ))}
      </div>
    </div>
  );
}
