import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AspectSelectionDialog } from "@/components/editor/extensions/macros/AspectSelectionDialog";

const aspects = [
  { planetA: "saturn", planetB: "mercury", type: "trine", orb: 0.8, applying: true },
  { planetA: "venus", planetB: "mars", type: "square", orb: 2.4, applying: false },
  { planetA: "saturn", planetB: "sun", type: "opposition", orb: 4.2, applying: true },
];

describe("AspectSelectionDialog", () => {
  it("filters visible aspects by planet and inserts only selected aspects", () => {
    const onInsert = vi.fn();

    render(
      <AspectSelectionDialog
        open
        aspects={aspects}
        initialOrb={5}
        initialPlanets={["saturn"]}
        onInsert={onInsert}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByText(/Saturn trine Mercury/)).toBeInTheDocument();
    expect(screen.getByText(/Saturn opposition Sun/)).toBeInTheDocument();
    expect(screen.queryByText(/Venus square Mars/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Deselect visible"));
    fireEvent.click(screen.getByLabelText(/Saturn trine Mercury/));
    fireEvent.click(screen.getByRole("button", { name: /insert selected/i }));

    expect(onInsert).toHaveBeenCalledWith([
      expect.objectContaining({ planetA: "saturn", planetB: "mercury", type: "trine" }),
    ]);
  });

  it("can narrow visible aspects by orb", () => {
    render(
      <AspectSelectionDialog
        open
        aspects={aspects}
        initialOrb={5}
        initialPlanets={[]}
        onInsert={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText(/max orb/i), { target: { value: "1" } });

    expect(screen.getByText(/Saturn trine Mercury/)).toBeInTheDocument();
    expect(screen.queryByText(/Venus square Mars/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Saturn opposition Sun/)).not.toBeInTheDocument();
  });
});
