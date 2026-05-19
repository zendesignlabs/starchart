"use client";

/**
 * useDashboardPreferences — DASH-09 hook (read + optimistic PATCH + rollback).
 *
 * Reads `dashboardPreferences` from PractitionerProfile via
 * `GET /api/settings/profile` on mount; exposes `{ prefs, isLoading, persist }`
 * where `persist(next)` optimistically updates local state and PATCHes the
 * same endpoint with body `{ dashboardPreferences: next }`. On PATCH failure,
 * rolls back local state AND fires `toast.error("Couldn't save dashboard
 * preferences")` from sonner.
 *
 * Pitfall 5 (RESEARCH §"Pitfall 5: dashboardPreferences race during rapid
 * hide/show") guard: every persist() fires a fetch concurrently, and a request
 * sequence number tracks the latest call. On failure, only rollback when this
 * request's seq is still the latest — this prevents an older failed PATCH
 * from clobbering a newer in-flight optimistic state. The local state always
 * reflects the LATEST persist() payload (optimistic ordering wins).
 *
 * SERVER-SIDE NOTE: when two PATCHes race, the server's final state is the
 * LAST one to arrive (which may not match client ordering). This is acceptable
 * for v1.2 — the user notices server drift only by reloading. A future
 * enhancement could add a request-id header for server-side last-write-wins
 * by token. Out of scope here.
 *
 * Test contract:
 *   src/__tests__/components/dashboard-preferences.test.tsx imports from
 *   "@/app/(app)/now/useDashboardPreferences" (5 RED→GREEN tests). A thin
 *   re-export module at that path forwards to this implementation.
 *
 * Implementation NOTE: the implementation lives in `src/hooks/` per the
 * Phase 11-15 plan's `files_modified` list; the duplicate `(app)/now/`
 * import path is preserved as a re-export for the test contract.
 *
 * Server contract: src/app/api/settings/profile/route.ts ProfileSchema accepts { dashboardPreferences: { hidden, cardConfigs } } verbatim.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

export type CardId =
  | "sky-now"
  | "lunation-cycle"
  | "active-aspects"
  | "upcoming-markers";

export type DashboardPreferences = {
  hidden?: CardId[];
  cardConfigs?: {
    "sky-now"?: { planets?: string[] };
    "lunation-cycle"?: { /* reserved for future per-card lunation settings */ };
    "active-aspects"?: { orb?: number; includeMinors?: boolean };
    "upcoming-markers"?: {
      horizonDays?: number;
      markerTypes?: ("ingress" | "station" | "eclipse" | "aspect")[];
    };
  };
};

export function useDashboardPreferences(initial?: DashboardPreferences) {
  const [prefs, setPrefs] = useState<DashboardPreferences>(initial ?? {});
  // When `initial` is provided, the caller (server component) has already
  // primed prefs from PractitionerProfile.dashboardPreferences — no client
  // fetch needed and `isLoading` is false from the start. When `initial` is
  // omitted, the hook fetches on mount and stays loading until the GET
  // resolves.
  const hasInitialRef = useRef<boolean>(initial !== undefined);
  const [isLoading, setIsLoading] = useState<boolean>(initial === undefined);
  // Pitfall 5 guard: monotonic sequence number — only the LATEST request can
  // trigger a rollback on failure. Earlier failed responses are ignored
  // because by then a newer optimistic payload has already won locally.
  const seqRef = useRef<number>(0);
  const latestSeqRef = useRef<number>(0);

  // Initial read on mount — `cancelled` flag prevents setState after unmount.
  // Skipped entirely when `initial` is provided (server-primed path).
  useEffect(() => {
    if (hasInitialRef.current) return;
    let cancelled = false;
    fetch("/api/settings/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (cancelled) return;
        if (!j || !j.profile) {
          setIsLoading(false);
          return;
        }
        const remote = j.profile.dashboardPreferences as
          | DashboardPreferences
          | null
          | undefined;
        if (remote && typeof remote === "object") setPrefs(remote);
        setIsLoading(false);
      })
      .catch(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * Optimistic update + concurrent PATCH. Each call:
   *   1. Captures `prev` (rollback target) BEFORE the optimistic update.
   *   2. Bumps `seqRef` and tags this request with a unique seq number.
   *   3. Optimistically `setPrefs(next)` — local state always reflects the
   *      latest persist() payload (ordering wins).
   *   4. Fires PATCH /api/settings/profile concurrently. Multiple in-flight
   *      PATCHes are allowed (Pitfall 5 guarantee is via seq comparison, not
   *      single-flight serialization).
   *   5. On failure: only rollback if THIS request is still the latest seq.
   *      Earlier failed responses are ignored — a newer optimistic payload
   *      has already won.
   */
  const persist = useCallback(
    async (next: DashboardPreferences) => {
      const prev = prefs;
      const mySeq = ++seqRef.current;
      latestSeqRef.current = mySeq;
      setPrefs(next); // optimistic — latest call always wins locally
      try {
        const r = await fetch("/api/settings/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dashboardPreferences: next }),
        });
        if (!r.ok) throw new Error(`${r.status}`);
      } catch {
        // Rollback only if THIS request is still the latest. If a newer
        // persist() has bumped latestSeqRef, the local state already reflects
        // a newer optimistic payload — clobbering it with `prev` would lose
        // the user's latest change. Per Pitfall 5: the latest call's failure
        // toast wins; older failures are silent.
        if (latestSeqRef.current === mySeq) {
          setPrefs(prev);
          toast.error("Couldn't save dashboard preferences");
        }
      }
    },
    [prefs],
  );

  return { prefs, isLoading, persist };
}
