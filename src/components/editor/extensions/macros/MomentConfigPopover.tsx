"use client";

/**
 * MomentConfigPopover — Phase 10 shared config-driven popover for all 4 macros.
 *
 * One component, four field-set presentations, driven by the `fields` array
 * resolved from `MACRO_FIELDS[props.macro]` (see ./shared.ts). Datetime input
 * mirrors `DateTimePickerPopover` (date+time → local Date → toISOString()).
 *
 * Critical UX:
 *   - When `props.showNullPersonError === true` (used for /transits-to in a
 *     Report whose subject is null) we render an inline yellow error banner
 *     and disable the Insert button instead of silently console.warn-ing.
 *
 * @see .planning/phases/10-editor-macros/10-CONTEXT.md §"MomentConfigPopover"
 * @see .planning/phases/10-editor-macros/10-RESEARCH.md §"Don't hand-roll"
 */

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { VisuallyHidden } from "radix-ui";
import { MACRO_FIELDS, type MacroKind } from "./shared";
import { geocode } from "@/lib/geocode";

const DIALOG_TITLES: Record<MacroKind, string> = {
  transits: "Insert transit chart",
  aspects: "Insert active aspects",
  lunation: "Insert lunation cycle",
  transitsTo: "Insert transits-to-natal",
  biwheelTransit: "Insert biwheel (natal × transit)",
};

export interface MomentConfigSubmit {
  momentUTC: string;
  location?: { lat: number; lng: number; name: string } | null;
  planets?: string[];
  showAspects?: boolean;
  orb?: number;
  aspectTypes?: string[];
  showMinors?: boolean;
  cycleAnchor?: "current" | "lastNew" | "nextFull" | "nextNew" | "all";
}

interface Props {
  open: boolean;
  anchorEl?: HTMLElement | null;
  macro: MacroKind;
  defaultOrb: number;
  defaultMinorAspects: boolean;
  defaultLocation?: { lat: number; lng: number; name: string } | null;
  /**
   * When true, render inline error banner ("Add a person to this report first.")
   * and disable the Insert button. Used by /transits-to in a Report surface
   * with no implicit subject person.
   */
  showNullPersonError?: boolean;
  onSubmit: (config: MomentConfigSubmit) => void;
  onCancel: () => void;
}

const ALL_PLANETS = [
  "sun",
  "moon",
  "mercury",
  "venus",
  "mars",
  "jupiter",
  "saturn",
  "uranus",
  "neptune",
  "pluto",
  "chiron",
];
const DEFAULT_PLANETS = [
  "sun",
  "moon",
  "mercury",
  "venus",
  "mars",
  "jupiter",
  "saturn",
];
const MAJOR_ASPECTS = ["conjunction", "opposition", "square", "trine", "sextile"];
const MINOR_ASPECTS = [
  "semisextile",
  "semisquare",
  "sesquiquadrate",
  "quincunx",
];

function nowLocalParts(): { date: string; time: string } {
  const d = new Date();
  const yy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return { date: `${yy}-${mm}-${dd}`, time: `${hh}:${mi}` };
}

export function MomentConfigPopover(props: Props) {
  // Widen the literal-tuple union from MACRO_FIELDS into a generic readonly
  // string array so .includes() with arbitrary field names typechecks
  // regardless of which macro is active. This is a presentational widening
  // only — the underlying contract in shared.ts stays narrow.
  const fields: readonly string[] = MACRO_FIELDS[props.macro];

  const initial = nowLocalParts();
  const [localDate, setLocalDate] = useState(initial.date);
  const [localTime, setLocalTime] = useState(initial.time);
  const [planets, setPlanets] = useState<string[]>(DEFAULT_PLANETS);
  const [showAspects, setShowAspects] = useState(false);
  const [orb, setOrb] = useState(props.defaultOrb);
  const [aspectTypes, setAspectTypes] = useState<string[]>([...MAJOR_ASPECTS]);
  const [showMinors, setShowMinors] = useState(props.defaultMinorAspects);
  const [cycleAnchor, setCycleAnchor] =
    useState<MomentConfigSubmit["cycleAnchor"]>("current");
  const [useLocation, setUseLocation] = useState(true);
  const [customLocationName, setCustomLocationName] = useState("");
  const [customLocation, setCustomLocation] = useState<
    { lat: number; lng: number; name: string } | null
  >(null);
  const [locationLookupState, setLocationLookupState] = useState<
    "idle" | "loading" | "not_found" | "error"
  >("idle");

  // Reset moment + orb-derived defaults whenever the popover (re)opens so a
  // freshly-invoked macro always shows "now" rather than the previous value.
  useEffect(() => {
    if (props.open) {
      const np = nowLocalParts();
      setLocalDate(np.date);
      setLocalTime(np.time);
      setOrb(props.defaultOrb);
      setShowMinors(props.defaultMinorAspects);
      setPlanets(props.macro === "aspects" ? ALL_PLANETS : DEFAULT_PLANETS);
      setUseLocation(true);
      setCustomLocationName("");
      setCustomLocation(null);
      setLocationLookupState("idle");
    }
  }, [props.open, props.defaultOrb, props.defaultMinorAspects]);

  async function lookupCustomLocation() {
    const query = customLocationName.trim();
    if (!query) return;
    setLocationLookupState("loading");
    try {
      const result = await geocode(query);
      if (result) {
        setCustomLocation({ lat: result.lat, lng: result.lng, name: query });
        setLocationLookupState("idle");
      } else {
        setCustomLocation(null);
        setLocationLookupState("not_found");
      }
    } catch {
      setCustomLocation(null);
      setLocationLookupState("error");
    }
  }

  function togglePlanet(p: string) {
    setPlanets((cur) =>
      cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]
    );
  }

  function toggleAspect(a: string) {
    setAspectTypes((cur) =>
      cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a]
    );
  }

  function handleSubmit() {
    if (props.showNullPersonError) {
      // Defensive — Insert is disabled in this state but guard regardless.
      return;
    }

    const local = new Date(`${localDate}T${localTime}`);
    const momentUTC = isNaN(local.getTime())
      ? new Date().toISOString()
      : local.toISOString();

    const payload: MomentConfigSubmit = { momentUTC };
    if (fields.includes("location")) {
      if (useLocation && props.defaultLocation) {
        payload.location = props.defaultLocation;
      } else if (customLocation) {
        payload.location = customLocation;
      } else {
        payload.location = null;
      }
    }
    if (fields.includes("planets")) payload.planets = planets;
    if (fields.includes("showAspects")) payload.showAspects = showAspects;
    if (fields.includes("orb")) payload.orb = orb;
    if (fields.includes("aspectTypes")) {
      payload.aspectTypes = showMinors
        ? [
            ...aspectTypes,
            ...MINOR_ASPECTS.filter((m) => !aspectTypes.includes(m)),
          ]
        : aspectTypes;
    }
    if (fields.includes("showMinors")) payload.showMinors = showMinors;
    if (fields.includes("cycleAnchor")) payload.cycleAnchor = cycleAnchor;
    props.onSubmit(payload);
  }

  if (!props.open) return null;

  const insertDisabled = props.showNullPersonError === true;

  return (
    <Dialog open={props.open} onOpenChange={(o) => { if (!o) props.onCancel(); }}>
      <DialogContent
        className="w-96 max-w-[calc(100%-2rem)] max-h-[calc(100dvh-4rem)] overflow-y-auto sm:max-w-96"
        showCloseButton={false}
      >
        <VisuallyHidden.Root>
          <DialogTitle>{DIALOG_TITLES[props.macro]}</DialogTitle>
        </VisuallyHidden.Root>
        <div className="flex flex-col gap-3">
          {props.showNullPersonError && (
            <div className="bg-accent-yellow border-2 border-border-black p-2 text-sm font-bold text-text-primary">
              ⚠ Add a person to this report first.
            </div>
          )}

          {fields.includes("moment") && (
            <div className="flex flex-col gap-1">
              <label className="text-xs font-bold uppercase tracking-wider">
                Moment
              </label>
              <div className="flex gap-2">
                <input
                  type="date"
                  value={localDate}
                  onChange={(e) => setLocalDate(e.target.value)}
                  className="border-4 border-border-black px-2 py-1 flex-1 bg-background-primary"
                />
                <input
                  type="time"
                  value={localTime}
                  onChange={(e) => setLocalTime(e.target.value)}
                  className="border-4 border-border-black px-2 py-1 bg-background-primary"
                />
              </div>
            </div>
          )}

          {fields.includes("location") && (
            <div className="flex flex-col gap-2">
              {props.defaultLocation && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={useLocation}
                    onChange={(e) => setUseLocation(e.target.checked)}
                  />
                  <span>
                    Use practice location ({props.defaultLocation.name})
                  </span>
                </label>
              )}

              {(!props.defaultLocation || !useLocation) && (
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold uppercase tracking-wider">
                    Custom location
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customLocationName}
                      onChange={(e) => {
                        setCustomLocationName(e.target.value);
                        if (customLocation) setCustomLocation(null);
                        if (locationLookupState !== "idle")
                          setLocationLookupState("idle");
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          lookupCustomLocation();
                        }
                      }}
                      placeholder="e.g. Mexico City"
                      className="border-4 border-border-black px-2 py-1 flex-1 bg-background-primary"
                    />
                    <button
                      type="button"
                      onClick={lookupCustomLocation}
                      disabled={
                        !customLocationName.trim() ||
                        locationLookupState === "loading"
                      }
                      className="px-3 py-1.5 text-sm font-bold border-4 border-border-black bg-background-primary text-text-primary disabled:opacity-50"
                    >
                      {locationLookupState === "loading" ? "…" : "Find"}
                    </button>
                  </div>
                  {customLocation && (
                    <p className="text-xs text-text-secondary">
                      ✓ {customLocation.name} ({customLocation.lat.toFixed(2)},{" "}
                      {customLocation.lng.toFixed(2)})
                    </p>
                  )}
                  {locationLookupState === "not_found" && (
                    <p className="text-xs font-bold text-text-primary">
                      ⚠ Location not found. Try a different query.
                    </p>
                  )}
                  {locationLookupState === "error" && (
                    <p className="text-xs font-bold text-text-primary">
                      ⚠ Lookup failed. Try again.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {fields.includes("planets") && (
            <div className="flex flex-col gap-1">
              <label className="text-xs font-bold uppercase tracking-wider">
                Planets
              </label>
              <div className="grid grid-cols-3 gap-1">
                {ALL_PLANETS.map((p) => (
                  <label
                    key={p}
                    className="flex items-center gap-1 text-sm capitalize"
                  >
                    <input
                      type="checkbox"
                      checked={planets.includes(p)}
                      onChange={() => togglePlanet(p)}
                    />
                    {p.replace("_", " ")}
                  </label>
                ))}
              </div>
            </div>
          )}

          {fields.includes("showAspects") && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showAspects}
                onChange={(e) => setShowAspects(e.target.checked)}
              />
              Include in-sky aspects
            </label>
          )}

          {fields.includes("orb") && (
            <div className="flex flex-col gap-1">
              <label className="text-xs font-bold uppercase tracking-wider">
                Orb (degrees)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                max="10"
                value={orb}
                onChange={(e) => setOrb(parseFloat(e.target.value) || 0)}
                className="border-4 border-border-black px-2 py-1 bg-background-primary"
              />
            </div>
          )}

          {fields.includes("aspectTypes") && (
            <div className="flex flex-col gap-1">
              <label className="text-xs font-bold uppercase tracking-wider">
                Aspect types
              </label>
              <div className="grid grid-cols-2 gap-1">
                {MAJOR_ASPECTS.map((a) => (
                  <label
                    key={a}
                    className="flex items-center gap-1 text-sm capitalize"
                  >
                    <input
                      type="checkbox"
                      checked={aspectTypes.includes(a)}
                      onChange={() => toggleAspect(a)}
                    />
                    {a}
                  </label>
                ))}
              </div>
            </div>
          )}

          {fields.includes("showMinors") && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showMinors}
                onChange={(e) => setShowMinors(e.target.checked)}
              />
              Include minor aspects
            </label>
          )}

          {fields.includes("cycleAnchor") && (
            <div className="flex flex-col gap-1">
              <label className="text-xs font-bold uppercase tracking-wider">
                Cycle anchor
              </label>
              <select
                value={cycleAnchor}
                onChange={(e) =>
                  setCycleAnchor(
                    e.target.value as MomentConfigSubmit["cycleAnchor"]
                  )
                }
                className="border-4 border-border-black px-2 py-1 bg-background-primary"
              >
                <option value="current">Current cycle (3 anchors + phase)</option>
                <option value="lastNew">Last new moon</option>
                <option value="nextFull">Next full moon</option>
                <option value="nextNew">Next new moon</option>
                <option value="all">All (with illumination)</option>
              </select>
            </div>
          )}

          {/* Sticky-bottom button row — stays in view even when the form
              overflows the viewport (e.g., /transits-to with all fields). */}
          <div className="sticky bottom-0 -mx-4 -mb-4 mt-2 flex gap-2 border-t-4 border-border-black bg-background-primary px-4 py-3">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={insertDisabled}
              className={`px-3 py-1.5 text-sm font-bold border-4 border-border-black bg-accent-yellow text-text-primary shadow-[4px_4px_0px_0px_#0A0A0A] transition-all ${
                insertDisabled
                  ? "opacity-50 cursor-not-allowed"
                  : "hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A]"
              }`}
            >
              Insert
            </button>
            <button
              type="button"
              onClick={props.onCancel}
              className="px-3 py-1.5 text-sm font-bold border-4 border-border-black bg-background-primary text-text-primary"
            >
              Cancel
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
