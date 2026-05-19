import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";

vi.mock("@tiptap/react", () => ({
  NodeViewWrapper: ({
    children,
    className,
    ...props
  }: {
    children: React.ReactNode;
    className?: string;
    [key: string]: unknown;
  }) => (
    <div className={className} {...props}>
      {children}
    </div>
  ),
}));

function makeNode(
  overrides?: Partial<{
    personId: string;
    personName: string;
    momentUTC: string;
    orb: number;
    includeMinors: boolean;
    cachedData: unknown;
    cachedAt: string | null;
    chartDataAt: string | null;
  }>
) {
  return {
    attrs: {
      personId: overrides?.personId ?? "person-A",
      personName: overrides?.personName ?? "Test Person",
      momentUTC: overrides?.momentUTC ?? "2026-04-29T12:00:00Z",
      orb: overrides?.orb ?? 1.0,
      includeMinors: overrides?.includeMinors ?? false,
      cachedData:
        overrides?.cachedData ?? {
          aspects: [
            {
              transiting: "mars",
              natal: "sun",
              type: "trine",
              orb: 0.3,
              applying: true,
              natalHouse: 5,
            },
          ],
        },
      cachedAt: overrides?.cachedAt ?? "2026-04-29T11:00:00Z",
      chartDataAt: overrides?.chartDataAt ?? "2026-04-29T10:00:00Z",
    },
  };
}

function makeExtension(
  editorSurface: "report" | "writing",
  reportSubjectPersonId: string | null
) {
  return { storage: { editorSurface, reportSubjectPersonId } };
}

describe("TransitsToBlockView", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.useFakeTimers();
  });

  it("renders cached aspects without fetching when chartDataAt matches Person.updatedAt", async () => {
    // /api/people/[id] returns updatedAt === chartDataAt (fresh)
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ updatedAt: "2026-04-29T10:00:00Z" }),
        })
      )
    );
    const { TransitsToBlockView } = await import(
      "@/components/editor/extensions/macros/TransitsToBlock/TransitsToBlockView"
    );
    const { container } = render(
      <TransitsToBlockView
        node={makeNode() as never}
        updateAttributes={vi.fn()}
        deleteNode={vi.fn()}
        extension={makeExtension("report", "person-A") as never}
      />
    );
    // Cached aspect content rendered
    expect(container.textContent).toContain("trine");
    // No stale pill
    expect(container.textContent).not.toContain("Natal updated since cache");
  });

  it("shows stale pill when Person.updatedAt > chartDataAt", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ updatedAt: "2026-04-29T15:00:00Z" }), // newer than chartDataAt
        })
      )
    );
    const { TransitsToBlockView } = await import(
      "@/components/editor/extensions/macros/TransitsToBlock/TransitsToBlockView"
    );
    const { container } = render(
      <TransitsToBlockView
        node={makeNode() as never}
        updateAttributes={vi.fn()}
        deleteNode={vi.fn()}
        extension={makeExtension("report", "person-A") as never}
      />
    );
    // Trigger debounced fetch (5s per CONTEXT.md). Wrap the advance in act()
    // so React's effect queue (setStale → re-render) flushes to the DOM
    // synchronously inside fake-timer microtask drain. Direct assertion
    // (no waitFor) — under vi.useFakeTimers, RTL's waitFor uses a faked
    // setInterval that never polls, so the assertion must be evaluated
    // immediately after the act-wrapped microtask drain completes.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    expect(container.textContent).toContain("Natal updated");
  });

  it("Recalculate updates cachedData + cachedAt + chartDataAt", async () => {
    const newAspects = {
      aspects: [
        {
          transiting: "venus",
          natal: "moon",
          type: "sextile",
          orb: 0.1,
          applying: false,
          natalHouse: 3,
        },
      ],
    };
    let callCount = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => {
        callCount++;
        if (callCount === 1)
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ updatedAt: "2026-04-29T20:00:00Z" }),
          });
        return Promise.resolve({ ok: true, json: () => Promise.resolve(newAspects) });
      })
    );
    const updateAttrs = vi.fn();
    const { TransitsToBlockView } = await import(
      "@/components/editor/extensions/macros/TransitsToBlock/TransitsToBlockView"
    );
    render(
      <TransitsToBlockView
        node={makeNode() as never}
        updateAttributes={updateAttrs}
        deleteNode={vi.fn()}
        extension={makeExtension("report", "person-A") as never}
      />
    );
    // Drain stale-detect effect (fake-timer + microtasks) inside act so
    // setState flushes before we click — otherwise the post-click
    // updateAttributes assertion races against an unflushed render.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    // Find recalculate button — direct DOM query, no fake-timer dependency.
    const btn = screen.getByTitle(/recalculate/i);
    await act(async () => {
      fireEvent.click(btn);
      // Drain microtasks so the recalculate fetch chain resolves and
      // updateAttributes is called. waitFor cannot be used here because
      // RTL's setInterval is faked under vi.useFakeTimers.
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(updateAttrs).toHaveBeenCalledWith(
      expect.objectContaining({
        cachedData: newAspects,
        cachedAt: expect.any(String),
        chartDataAt: expect.any(String),
      })
    );
  });
});
