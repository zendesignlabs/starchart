import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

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

function makeNode(personId: string, personName: string) {
  return {
    attrs: {
      personId,
      personName,
      momentUTC: "2026-04-29T12:00:00Z",
      orb: 1.0,
      includeMinors: false,
      cachedData: { aspects: [] },
      cachedAt: "2026-04-29T11:00:00Z",
      chartDataAt: "2026-04-29T10:00:00Z",
    },
  };
}

describe("TransitsToBlockView person-mismatch banner (Report surface)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ updatedAt: "2026-04-29T10:00:00Z" }),
        })
      )
    );
  });

  it("shows yellow warning when block personId !== reportSubjectPersonId in Report surface", async () => {
    const { TransitsToBlockView } = await import(
      "@/components/editor/extensions/macros/TransitsToBlock/TransitsToBlockView"
    );
    const { container } = render(
      <TransitsToBlockView
        node={makeNode("person-A", "Alice") as never}
        updateAttributes={vi.fn()}
        deleteNode={vi.fn()}
        extension={
          {
            storage: {
              editorSurface: "report",
              reportSubjectPersonId: "person-B",
            },
          } as never
        }
      />
    );
    expect(container.textContent).toMatch(/Alice/);
    expect(container.textContent).toMatch(/(was created for|warning|⚠)/i);
    // Inline actions present
    expect(container.textContent).toMatch(/recalculate/i);
    expect(container.textContent).toMatch(/remove/i);
  });

  it("does NOT show warning in Writing surface even if personId differs", async () => {
    const { TransitsToBlockView } = await import(
      "@/components/editor/extensions/macros/TransitsToBlock/TransitsToBlockView"
    );
    const { container } = render(
      <TransitsToBlockView
        node={makeNode("person-A", "Alice") as never}
        updateAttributes={vi.fn()}
        deleteNode={vi.fn()}
        extension={
          {
            storage: {
              editorSurface: "writing",
              reportSubjectPersonId: null,
            },
          } as never
        }
      />
    );
    expect(container.textContent).not.toMatch(/was created for/i);
  });

  it("clicking 'recalculate' inline action updates personId to reportSubjectPersonId and re-fetches", async () => {
    const updateAttrs = vi.fn();
    let callCount = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => {
        callCount++;
        if (callCount === 1)
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ updatedAt: "2026-04-29T10:00:00Z" }),
          });
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ aspects: [] }) });
      })
    );
    const { TransitsToBlockView } = await import(
      "@/components/editor/extensions/macros/TransitsToBlock/TransitsToBlockView"
    );
    render(
      <TransitsToBlockView
        node={makeNode("person-A", "Alice") as never}
        updateAttributes={updateAttrs}
        deleteNode={vi.fn()}
        extension={
          {
            storage: {
              editorSurface: "report",
              reportSubjectPersonId: "person-B",
            },
          } as never
        }
      />
    );
    const btn = await screen.findByText(/recalculate/i);
    fireEvent.click(btn);
    await waitFor(() => {
      expect(updateAttrs).toHaveBeenCalledWith(
        expect.objectContaining({ personId: "person-B" })
      );
    });
  });

  it("clicking 'remove' inline action calls deleteNode", async () => {
    const deleteNode = vi.fn();
    const { TransitsToBlockView } = await import(
      "@/components/editor/extensions/macros/TransitsToBlock/TransitsToBlockView"
    );
    render(
      <TransitsToBlockView
        node={makeNode("person-A", "Alice") as never}
        updateAttributes={vi.fn()}
        deleteNode={deleteNode}
        extension={
          {
            storage: {
              editorSurface: "report",
              reportSubjectPersonId: "person-B",
            },
          } as never
        }
      />
    );
    const btn = await screen.findByText(/remove/i);
    fireEvent.click(btn);
    expect(deleteNode).toHaveBeenCalled();
  });
});
