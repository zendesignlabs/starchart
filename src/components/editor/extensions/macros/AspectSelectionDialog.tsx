"use client";

import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export interface SelectableAspect {
  planetA: string;
  planetB: string;
  type: string;
  orb: number;
  applying: boolean;
}

interface Props {
  open: boolean;
  aspects: SelectableAspect[];
  initialOrb: number;
  initialPlanets: string[];
  onInsert: (aspects: SelectableAspect[]) => void;
  onCancel: () => void;
}

const PLANET_LABELS: Record<string, string> = {
  sun: "Sun", moon: "Moon", mercury: "Mercury", venus: "Venus", mars: "Mars",
  jupiter: "Jupiter", saturn: "Saturn", uranus: "Uranus", neptune: "Neptune",
  pluto: "Pluto", chiron: "Chiron", north_node: "North Node",
};

const ASPECT_LABELS: Record<string, string> = {
  conjunction: "conjunction",
  opposition: "opposition",
  square: "square",
  trine: "trine",
  sextile: "sextile",
  semisextile: "semi-sextile",
  semisquare: "semi-square",
  sesquiquadrate: "sesquiquadrate",
  quincunx: "quincunx",
};

function aspectKey(a: SelectableAspect): string {
  return `${a.planetA}|${a.planetB}|${a.type}|${a.orb.toFixed(4)}|${a.applying ? "a" : "s"}`;
}

function aspectLabel(a: SelectableAspect): string {
  const pa = PLANET_LABELS[a.planetA] ?? a.planetA;
  const pb = PLANET_LABELS[a.planetB] ?? a.planetB;
  const type = ASPECT_LABELS[a.type] ?? a.type;
  return `${pa} ${type} ${pb}`;
}

function aspectContainsPlanet(a: SelectableAspect, planet: string): boolean {
  return a.planetA === planet || a.planetB === planet;
}

export function AspectSelectionDialog(props: Props) {
  const [maxOrb, setMaxOrb] = useState(props.initialOrb);
  const [planetFilter, setPlanetFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"orb" | "planet">("orb");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const availablePlanets = useMemo(() => {
    const planets = new Set<string>();
    for (const aspect of props.aspects) {
      planets.add(aspect.planetA);
      planets.add(aspect.planetB);
    }
    return [...planets].sort((a, b) => (PLANET_LABELS[a] ?? a).localeCompare(PLANET_LABELS[b] ?? b));
  }, [props.aspects]);

  const visibleAspects = useMemo(() => {
    return props.aspects
      .filter((aspect) => Math.abs(aspect.orb) <= maxOrb)
      .filter((aspect) => planetFilter === "all" || aspectContainsPlanet(aspect, planetFilter))
      .slice()
      .sort((a, b) => {
        if (sortBy === "planet") return aspectLabel(a).localeCompare(aspectLabel(b)) || Math.abs(a.orb) - Math.abs(b.orb);
        return Math.abs(a.orb) - Math.abs(b.orb);
      });
  }, [props.aspects, maxOrb, planetFilter, sortBy]);

  useEffect(() => {
    if (!props.open) return;
    setMaxOrb(props.initialOrb);
    setPlanetFilter(props.initialPlanets.length === 1 ? props.initialPlanets[0] : "all");
    setSortBy("orb");
    const initialPlanetSet = new Set(props.initialPlanets);
    setSelected(new Set(
      props.aspects
        .filter((aspect) => Math.abs(aspect.orb) <= props.initialOrb)
        .filter((aspect) => initialPlanetSet.size === 0 || initialPlanetSet.has(aspect.planetA) || initialPlanetSet.has(aspect.planetB))
        .map(aspectKey)
    ));
  }, [props.open, props.aspects, props.initialOrb, props.initialPlanets]);

  if (!props.open) return null;

  const visibleKeys = visibleAspects.map(aspectKey);
  const allVisibleSelected = visibleKeys.length > 0 && visibleKeys.every((key) => selected.has(key));
  const selectedAspects = props.aspects.filter((aspect) => selected.has(aspectKey(aspect)));

  const toggle = (key: string) => {
    setSelected((cur) => {
      const next = new Set(cur);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleVisible = () => {
    setSelected((cur) => {
      const next = new Set(cur);
      if (allVisibleSelected) {
        for (const key of visibleKeys) next.delete(key);
      } else {
        for (const key of visibleKeys) next.add(key);
      }
      return next;
    });
  };

  return (
    <Dialog open={props.open} onOpenChange={(open) => { if (!open) props.onCancel(); }}>
      <DialogContent className="w-[min(760px,calc(100%-2rem))] max-h-[calc(100dvh-4rem)] overflow-y-auto" showCloseButton={false}>
        <DialogTitle className="text-lg font-bold">Select aspects to insert</DialogTitle>
        <DialogDescription>
          Filter by planet or orb, then choose the exact aspects to include in the prose block.
        </DialogDescription>
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-sm font-bold">
              Max orb
              <input
                type="number"
                min="1"
                max="12"
                step="1"
                value={maxOrb}
                onChange={(e) => setMaxOrb(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                className="border-4 border-border-black bg-background-primary px-2 py-1 font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-bold">
              Planet filter
              <select
                value={planetFilter}
                onChange={(e) => setPlanetFilter(e.target.value)}
                className="border-4 border-border-black bg-background-primary px-2 py-1 font-normal"
              >
                <option value="all">All planets</option>
                {availablePlanets.map((planet) => (
                  <option key={planet} value={planet}>{PLANET_LABELS[planet] ?? planet}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-bold">
              Sort
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "orb" | "planet")}
                className="border-4 border-border-black bg-background-primary px-2 py-1 font-normal"
              >
                <option value="orb">Tightest orb first</option>
                <option value="planet">Planet/name</option>
              </select>
            </label>
          </div>

          <div className="flex items-center justify-between gap-3 text-sm">
            <button type="button" onClick={toggleVisible} className="font-bold underline">
              {allVisibleSelected ? "Deselect visible" : "Select visible"}
            </button>
            <span className="text-text-secondary">
              {selectedAspects.length} selected · {visibleAspects.length} visible · {props.aspects.length} fetched
            </span>
          </div>

          <div className="max-h-80 overflow-y-auto border-4 border-border-black bg-background-primary">
            {visibleAspects.length === 0 ? (
              <div className="p-3 text-sm text-text-secondary">No aspects match these filters.</div>
            ) : visibleAspects.map((aspect) => {
              const key = aspectKey(aspect);
              return (
                <label key={key} className="flex items-start gap-3 border-b-2 border-border-black/20 px-3 py-2 text-sm last:border-b-0">
                  <input
                    type="checkbox"
                    checked={selected.has(key)}
                    onChange={() => toggle(key)}
                    className="mt-1"
                  />
                  <span className="flex-1">
                    <span className="font-bold">{aspectLabel(aspect)}</span>
                    <span className="text-text-secondary"> — {Math.abs(aspect.orb).toFixed(2)}° {aspect.applying ? "applying" : "separating"}</span>
                  </span>
                </label>
              );
            })}
          </div>

          <div className="sticky bottom-0 -mx-4 -mb-4 flex gap-2 border-t-4 border-border-black bg-background-primary px-4 py-3">
            <button
              type="button"
              onClick={() => props.onInsert(selectedAspects.sort((a, b) => Math.abs(a.orb) - Math.abs(b.orb)))}
              disabled={selectedAspects.length === 0}
              className="px-3 py-1.5 text-sm font-bold border-4 border-border-black bg-accent-yellow text-text-primary shadow-[4px_4px_0px_0px_#0A0A0A] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Insert selected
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
