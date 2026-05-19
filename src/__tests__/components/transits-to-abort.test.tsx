import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

vi.mock("@tiptap/react", () => ({
  NodeViewWrapper: ({
    children,
    ...props
  }: {
    children: React.ReactNode;
    [key: string]: unknown;
  }) => <div {...props}>{children}</div>,
}));

describe("TransitsToBlockView AbortController race", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("rapid double-recalculate: only the last fetch's result is committed", async () => {
    const fetchCalls: {
      signal: AbortSignal;
      resolve: (v: unknown) => void;
      rejected: boolean;
    }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (url: string, opts?: { signal?: AbortSignal; method?: string }) => {
          // Only intercept the recalculate POST — let initial /api/people/[id] resolve immediately
          if (url.includes("transits-to-natal")) {
            return new Promise((resolve, reject) => {
              const entry = { signal: opts!.signal!, resolve, rejected: false };
              fetchCalls.push(entry);
              opts!.signal!.addEventListener("abort", () => {
                entry.rejected = true;
                const err = new DOMException("aborted", "AbortError");
                reject(err);
              });
            });
          }
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ updatedAt: "2026-04-29T10:00:00Z" }),
          });
        }
      )
    );

    const updateAttrs = vi.fn();
    const node = {
      attrs: {
        personId: "person-A",
        personName: "Alice",
        momentUTC: "2026-04-29T12:00:00Z",
        orb: 1.0,
        includeMinors: false,
        cachedData: { aspects: [] },
        cachedAt: "2026-04-29T11:00:00Z",
        chartDataAt: "2026-04-29T10:00:00Z",
      },
    };
    const { TransitsToBlockView } = await import(
      "@/components/editor/extensions/macros/TransitsToBlock/TransitsToBlockView"
    );
    render(
      <TransitsToBlockView
        node={node as never}
        updateAttributes={updateAttrs}
        deleteNode={vi.fn()}
        extension={
          {
            storage: {
              editorSurface: "report",
              reportSubjectPersonId: "person-A",
            },
          } as never
        }
      />
    );

    const btn = await screen.findByTitle(/recalculate/i);
    // Fire two rapid clicks — first should abort, second should resolve
    fireEvent.click(btn);
    await new Promise((r) => setTimeout(r, 5));
    fireEvent.click(btn);

    // Wait for two fetches in queue
    await waitFor(() => expect(fetchCalls.length).toBe(2));

    // Resolve second BEFORE first; first should already be aborted
    fetchCalls[1].resolve({
      ok: true,
      json: () =>
        Promise.resolve({
          aspects: [
            {
              transiting: "second",
              natal: "sun",
              type: "trine",
              orb: 0.1,
            },
          ],
        }),
    });

    await waitFor(() => {
      expect(fetchCalls[0].rejected).toBe(true);
      expect(updateAttrs).toHaveBeenCalledWith(
        expect.objectContaining({
          cachedData: expect.objectContaining({
            aspects: expect.arrayContaining([
              expect.objectContaining({ transiting: "second" }),
            ]),
          }),
        })
      );
    });
  });
});
