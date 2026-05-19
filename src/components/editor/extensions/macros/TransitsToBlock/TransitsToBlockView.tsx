"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { NodeViewWrapper } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";
import { DateTime } from "luxon";
import { AlertTriangle } from "lucide-react";

/**
 * /transits-to view — HYBRID NodeView (live on person side, static on moment side).
 *
 * Unlike Pattern 2 macros, this NodeView IS allowed to fetch — it must:
 * 1. Compare Person.updatedAt with attrs.chartDataAt to detect stale state.
 * 2. Render cached aspects from attrs.cachedData (does not refetch on initial render).
 * 3. Refetch via recalculate button → POST /api/now/transits-to-natal → updateAttrs.
 *
 * Stale-detection uses a single AbortController-aware useEffect: a 5s setTimeout
 * starts a fetch (signaled by the controller); the cleanup tears down both the
 * timeout and the in-flight fetch atomically. This collapses the older
 * 2-effect (debounce-flag + dependent fetch) pattern that was incompatible with
 * React 19 + vi.useFakeTimers (plan 10-09 fix; see 10-06-SUMMARY.md deferral).
 *
 * Recalculate flow (button + mismatch-banner inline action) shares a single
 * recalculateCtrlRef — rapid double-clicks abort the previous in-flight fetch
 * before starting the new one (RESEARCH §Pitfall 7 + Pattern 5).
 */

interface Aspect {
  transiting: string;
  natal: string;
  type: string;
  orb: number;
  applying: boolean;
  natalHouse?: number;
}

interface CachedData {
  aspects?: Aspect[];
  calculatedAt?: string;
}

const PLANET_LABELS: Record<string, string> = {
  sun: "Sun",
  moon: "Moon",
  mercury: "Mercury",
  venus: "Venus",
  mars: "Mars",
  jupiter: "Jupiter",
  saturn: "Saturn",
  uranus: "Uranus",
  neptune: "Neptune",
  pluto: "Pluto",
  chiron: "Chiron",
  north_node: "North Node",
};

const ASPECT_LABELS: Record<string, string> = {
  conjunction: "conjunct",
  opposition: "opposite",
  square: "square",
  trine: "trine",
  sextile: "sextile",
  semisextile: "semi-sextile",
  semisquare: "semi-square",
  sesquiquadrate: "sesquiquadrate",
  quincunx: "quincunx",
  quintile: "quintile",
};

function formatPlanet(p: string): string {
  return PLANET_LABELS[p] ?? p;
}

function formatAspect(a: string): string {
  return ASPECT_LABELS[a] ?? a;
}

function formatTimestamp(utc: string, timezone: string | null): string {
  try {
    return DateTime.fromISO(utc, { zone: "utc" })
      .setZone(timezone ?? "local")
      .toFormat("LLLL d, yyyy · h:mm a ZZZZ");
  } catch {
    return utc;
  }
}

export function TransitsToBlockView(props: NodeViewProps) {
  const { node, updateAttributes, deleteNode, extension } = props;
  const attrs = node.attrs as {
    personId: string;
    personName: string;
    momentUTC: string;
    timezone: string | null;
    orb: number;
    includeMinors: boolean;
    cachedData: CachedData | null;
    cachedAt: string | null;
    chartDataAt: string | null;
  };

  // Surface-context props from extension storage (set by Editor.tsx
  // TransitsToBlock.extend({ addStorage }) — see plan 10-08 Task 1).
  // Mirrors MacroSurfaceStorage shape so the test's `extension.storage`
  // mock and production wiring resolve to the same shape.
  const extStorage = (
    extension as
      | {
          storage?: {
            editorSurface?: "report" | "writing";
            reportSubjectPersonId?: string | null;
          };
        }
      | undefined
  )?.storage;
  const editorSurface: "report" | "writing" =
    extStorage?.editorSurface === "writing" ? "writing" : "report";
  const reportSubjectPersonId: string | null =
    extStorage?.reportSubjectPersonId ?? null;

  // Person-mismatch detection — Report surface only. Writing surface
  // allows cross-person blocks per CONTEXT.md, so banner never renders there.
  const isMismatch =
    editorSurface === "report" &&
    reportSubjectPersonId !== null &&
    attrs.personId !== null &&
    attrs.personId !== reportSubjectPersonId;

  const [stale, setStale] = useState(false);
  const [recalculating, setRecalculating] = useState(false);

  // Per-invocation AbortController for race-free recalculate (RESEARCH §Pitfall 7).
  // Each handleRecalculate / handleAdoptCurrentSubject call aborts the previous
  // controller before starting a new fetch. Shared across both handlers so the
  // banner action and the hover button never run two recalculates concurrently.
  const recalculateCtrlRef = useRef<AbortController | null>(null);

  // On unmount: abort any pending recalculate so setState is never called on
  // an unmounted tree (avoids "set state on unmounted" warnings).
  useEffect(() => {
    return () => {
      recalculateCtrlRef.current?.abort();
    };
  }, []);

  // Debounced stale-detection: after 5s, fetch Person.updatedAt and compare
  // with chartDataAt. Single useEffect with merged timeout + AbortController
  // cleanup — the prior 2-effect (debounce-flag + dependent fetch) split was
  // incompatible with React 19 + vi.useFakeTimers because the chained
  // setState → re-render → useEffect → fetch.then() → setState pattern
  // produced microtask-drain ordering bugs under fake timers.
  const personId = attrs.personId;
  const chartDataAt = attrs.chartDataAt;
  useEffect(() => {
    if (!personId || !chartDataAt) return;
    const ctrl = new AbortController();
    const timeout = setTimeout(() => {
      fetch(`/api/people/${personId}`, { signal: ctrl.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((person: { updatedAt?: string } | null) => {
          if (!person?.updatedAt) return;
          const personDt = DateTime.fromISO(person.updatedAt);
          const cacheDt = DateTime.fromISO(chartDataAt);
          setStale(personDt > cacheDt);
        })
        .catch((e: unknown) => {
          // Silent on AbortError (cleanup) — stale detection is best-effort
          if (e instanceof DOMException && e.name === "AbortError") return;
        });
    }, 5000);
    return () => {
      clearTimeout(timeout);
      ctrl.abort();
    };
  }, [personId, chartDataAt]);

  // Shared recalculate body — both the hover button and the mismatch-banner
  // "recalculate" action funnel through this. Captures `targetPersonId` so the
  // banner action can adopt the current report subject's ID while the button
  // reuses the block's existing personId.
  const runRecalculate = useCallback(
    (targetPersonId: string, options?: { adoptSubject?: boolean }) => {
      if (!attrs.momentUTC) return;

      // Race-free: abort any pending recalculate before starting a new one.
      recalculateCtrlRef.current?.abort();
      const ctrl = new AbortController();
      recalculateCtrlRef.current = ctrl;

      setRecalculating(true);

      // Optimistic personId flip when adopting current subject — Test 3 of
      // transits-to-mismatch.test.tsx asserts updateAttrs called with
      // {personId: 'person-B'} synchronously on click.
      if (options?.adoptSubject) {
        updateAttributes({ personId: targetPersonId, personName: "" });
      }

      // Helper for the optional pre-fetch of Person.updatedAt → chartDataAt.
      // For the hover-button flow we sample updatedAt to keep stale-detection
      // accurate; for the adopt-subject flow we use nowIso directly because
      // the subject is fresh by definition.
      const fetchPersonUpdatedAt = options?.adoptSubject
        ? Promise.resolve<string | null>(null)
        : fetch(`/api/people/${targetPersonId}`, { signal: ctrl.signal })
            .then((res) => (res.ok ? res.json() : null))
            .then((p: { updatedAt?: string } | null) => p?.updatedAt ?? null)
            .catch((e: unknown) => {
              if (e instanceof DOMException && e.name === "AbortError") {
                throw e;
              }
              return null;
            });

      fetchPersonUpdatedAt
        .then((personUpdatedAt) =>
          fetch("/api/now/transits-to-natal", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              personId: targetPersonId,
              momentUTC: attrs.momentUTC,
              orb: attrs.orb,
              includeMinors: attrs.includeMinors,
            }),
            signal: ctrl.signal,
          }).then(async (r) => {
            if (!r.ok) throw new Error(`status ${r.status}`);
            const data = (await r.json()) as CachedData;
            return { data, personUpdatedAt };
          })
        )
        .then(({ data, personUpdatedAt }) => {
          const nowIso = new Date().toISOString();
          const next: Record<string, unknown> = {
            cachedData: data,
            cachedAt: nowIso,
            chartDataAt: personUpdatedAt ?? nowIso,
          };
          if (options?.adoptSubject) {
            next.personId = targetPersonId;
            next.personName = "";
          }
          updateAttributes(next);
          setStale(false);
        })
        .catch((e: unknown) => {
          // Silent on AbortError (older invocation aborted by newer one)
          if (e instanceof DOMException && e.name === "AbortError") return;
          // Other errors are best-effort — user can retry via UI.
        })
        .finally(() => {
          // Only clear ref + flip recalculating flag if THIS invocation's
          // controller is still the latest — avoids racing with a newer
          // recalculate that has already replaced it.
          if (recalculateCtrlRef.current === ctrl) {
            recalculateCtrlRef.current = null;
            setRecalculating(false);
          }
        });
    },
    [attrs.momentUTC, attrs.orb, attrs.includeMinors, updateAttributes]
  );

  const handleRecalculate = useCallback(() => {
    if (!attrs.personId) return;
    runRecalculate(attrs.personId);
  }, [attrs.personId, runRecalculate]);

  // Banner "recalculate" inline action — adopts current report subject.
  // Updates personId to reportSubjectPersonId (optimistically) and re-fetches
  // fresh aspects for the new subject via the same /api/now/transits-to-natal
  // endpoint. Distinct from handleRecalculate (which keeps the same personId).
  const handleAdoptCurrentSubject = useCallback(() => {
    if (!reportSubjectPersonId) return;
    runRecalculate(reportSubjectPersonId, { adoptSubject: true });
  }, [reportSubjectPersonId, runRecalculate]);

  const handleRemove = useCallback(() => {
    deleteNode();
  }, [deleteNode]);

  const aspects = attrs.cachedData?.aspects ?? [];

  return (
    <NodeViewWrapper
      className="transits-to-block my-6 group relative"
      data-macro="transitsTo"
      data-person-id={attrs.personId}
    >
      {isMismatch && (
        <div className="bg-accent-yellow border-2 border-border-black p-3 mb-3 text-sm font-bold text-text-primary">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <div>
              <span>
                ⚠ This block was created for {attrs.personName || "another person"}.
              </span>{" "}
              <span>Current subject is {reportSubjectPersonId}.</span>
              <div className="mt-2 flex gap-3">
                <button
                  type="button"
                  onClick={handleAdoptCurrentSubject}
                  className="underline text-text-primary font-bold"
                >
                  recalculate
                </button>
                <button
                  type="button"
                  onClick={handleRemove}
                  className="underline text-text-primary font-bold"
                >
                  remove
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      <div className="flex items-baseline justify-between gap-2 mb-2">
        <div className="text-xs text-text-secondary font-bold uppercase tracking-wider min-w-0 break-words">
          Transits to {attrs.personName} · {formatTimestamp(attrs.momentUTC, attrs.timezone)}
        </div>
        <button
          type="button"
          onClick={handleRecalculate}
          aria-busy={recalculating}
          title="Recalculate"
          aria-label="Recalculate transits-to-natal"
          className="min-h-8 min-w-8 rounded-sm opacity-0 group-hover:opacity-100 transition-opacity text-text-secondary hover:text-text-primary hover:bg-background-secondary text-sm shrink-0"
        >
          {recalculating ? "…" : "↻"}
        </button>
      </div>

      {stale && (
        <div className="mb-2 inline-block bg-accent-yellow text-text-primary text-xs font-bold px-2 py-1 border-2 border-border-black">
          ⚠ Natal updated since cache — click to recalculate
        </div>
      )}

      {aspects.length === 0 ? (
        <div className="text-sm text-text-secondary italic">No aspects within orb.</div>
      ) : (
        <div className="space-y-1">
          {aspects.map((a, i) => (
            <div key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-0.5">
              <span className="text-sm tabular-nums text-text-primary min-w-[12rem]">
                {formatPlanet(a.transiting)} {formatAspect(a.type)} {formatPlanet(a.natal)}
              </span>
              <span className="text-sm text-text-secondary tabular-nums">
                {a.orb.toFixed(2)}° {a.applying ? "applying" : "separating"}
                {a.natalHouse !== undefined && ` · house ${a.natalHouse}`}
              </span>
            </div>
          ))}
        </div>
      )}
    </NodeViewWrapper>
  );
}
