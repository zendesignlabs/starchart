import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// DASH-09 — useDashboardPreferences hook contract.
//
// Production paths under test (do NOT exist yet — Wave 0 RED):
//   - @/app/(app)/now/useDashboardPreferences  (default or named export)
//
// Hook contract (recorded for the implementer of plan 11-15):
//   const { prefs, persist } = useDashboardPreferences(initial: DashboardPreferences);
//   - prefs: DashboardPreferences  (current local state, optimistic)
//   - persist(next: DashboardPreferences): Promise<void>
//     fires PATCH /api/settings/profile with body
//     `{ dashboardPreferences: next }`. On !ok response, reverts state and
//     calls toast.error("Couldn't save dashboard preferences").

// Mock sonner BEFORE importing the hook (so import-time module resolution wires the mock).
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

import {
  useDashboardPreferences,
  type DashboardPreferences,
} from "@/app/(app)/now/useDashboardPreferences";
import { toast } from "sonner";

// The hook's `DashboardPreferences` type uses a strict CardId union for
// `hidden`. Using the production type here keeps fixtures type-safe AND
// surfaces typos in card IDs at test-write time.
type Prefs = DashboardPreferences;

describe("useDashboardPreferences (DASH-09)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ profile: {} }) });
    vi.stubGlobal("fetch", fetchMock);
    vi.mocked(toast.error).mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("Test 1: persist() calls fetch('/api/settings/profile', { method: 'PATCH', body: JSON.stringify({ dashboardPreferences: ... }) })", async () => {
    const { result } = renderHook(() => useDashboardPreferences({ hidden: [] } as Prefs));
    await act(async () => {
      await result.current.persist({ hidden: ["active-aspects"] });
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/settings/profile",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ dashboardPreferences: { hidden: ["active-aspects"] } }),
      }),
    );
  });

  it("Test 2: optimistic update — local state changes BEFORE fetch resolves", async () => {
    let resolveFetch!: (v: unknown) => void;
    fetchMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFetch = (v) => resolve(v as Response);
        }),
    );
    const { result } = renderHook(() => useDashboardPreferences({ hidden: [] } as Prefs));
    expect(result.current.prefs.hidden).toEqual([]);
    let pending: Promise<void> | undefined;
    act(() => {
      pending = result.current.persist({ hidden: ["sky-now"] });
    });
    // Local state is optimistic — visible immediately.
    expect(result.current.prefs.hidden).toEqual(["sky-now"]);
    await act(async () => {
      resolveFetch({ ok: true, json: async () => ({}) } as Response);
      await pending;
    });
  });

  it("Test 3: on fetch failure, state reverts AND sonner toast.error is called with 'Couldn't save dashboard preferences'", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) });
    const initial: Prefs = { hidden: [] };
    const { result } = renderHook(() => useDashboardPreferences(initial));
    await act(async () => {
      // CardId 'lunation-cycle' is the locked vocabulary (RESEARCH §"Pitfall 3")
      // — drives plan 09-04 hook reconciliation away from the legacy 'lunation'.
      await result.current.persist({ hidden: ["lunation-cycle"] });
    });
    expect(result.current.prefs.hidden).toEqual([]);
    expect(toast.error).toHaveBeenCalledWith("Couldn't save dashboard preferences");
  });

  it("Test 4: rapid succession persist calls — second call's state wins regardless of network ordering", async () => {
    // First call resolves SLOWLY (after the second), second resolves FAST.
    let resolveFirst!: (v: unknown) => void;
    let resolveSecond!: (v: unknown) => void;
    fetchMock
      .mockImplementationOnce(
        () => new Promise((r) => (resolveFirst = (v) => r(v as Response))),
      )
      .mockImplementationOnce(
        () => new Promise((r) => (resolveSecond = (v) => r(v as Response))),
      );
    const { result } = renderHook(() => useDashboardPreferences({ hidden: [] } as Prefs));
    let p1: Promise<void> | undefined;
    let p2: Promise<void> | undefined;
    act(() => {
      p1 = result.current.persist({ hidden: ["sky-now"] });
    });
    act(() => {
      p2 = result.current.persist({ hidden: ["sky-now", "lunation-cycle"] });
    });
    // Resolve out of order: second first, then first.
    await act(async () => {
      resolveSecond({ ok: true, json: async () => ({}) } as Response);
      await p2;
      resolveFirst({ ok: true, json: async () => ({}) } as Response);
      await p1;
    });
    // The final state must reflect the SECOND call (not the first).
    // 'lunation-cycle' is the locked CardId per the Phase 9 zod schema.
    expect(result.current.prefs.hidden).toEqual(["sky-now", "lunation-cycle"]);
  });

  it("Test 5: hide-then-restore round trip — final state is { hidden: [] }", async () => {
    const { result } = renderHook(() => useDashboardPreferences({ hidden: [] } as Prefs));
    await act(async () => {
      await result.current.persist({ hidden: ["sky-now"] });
    });
    expect(result.current.prefs.hidden).toEqual(["sky-now"]);
    await act(async () => {
      await result.current.persist({ hidden: [] });
    });
    expect(result.current.prefs.hidden).toEqual([]);
  });

  it("Test 6: persist({ cardConfigs }) sends the cardConfigs key (not 'cards')", async () => {
    // Phase 9 RED contract: locks the schema field name to 'cardConfigs'
    // (RESEARCH §Pattern 4 + §Pitfall 2). Drives plan 09-04 to refactor
    // useDashboardPreferences from `cards` → `cardConfigs`.
    const { result } = renderHook(() => useDashboardPreferences({ hidden: [] } as Prefs));
    await act(async () => {
      await result.current.persist({
        cardConfigs: { "lunation-cycle": { orb: 4 } },
      } as unknown as Prefs);
    });
    const callBody = (fetchMock.mock.calls[0][1] as { body: string }).body;
    expect(callBody).toContain('"cardConfigs"');
    expect(callBody).not.toContain('"cards":');
    expect(callBody).toContain('"lunation-cycle"');
  });
});
