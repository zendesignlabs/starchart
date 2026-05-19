"use client";

import { useState } from "react";
import type { Editor } from "@tiptap/core";
import { geocode } from "@/lib/geocode";
import { findNearbyLines } from "@/lib/geo";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  editor: Editor;
  personId: string | null;
}

export function PlacePickerModal({ isOpen, onClose, editor, personId }: Props) {
  const [cityInput, setCityInput] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  async function handleInsert() {
    if (!cityInput.trim()) return;
    setLoading(true);

    let linesText = "";

    try {
      // Geocode the city to get coordinates
      const geo = await geocode(cityInput.trim());
      if (geo && personId) {
        // Fetch ACG lines for this person
        const linesRes = await fetch(`/api/maps/lines/${personId}`);
        if (linesRes.ok) {
          const linesData = await linesRes.json();
          const allLines = linesData.lines as Array<{ planet: string; lineType: string; coordinates: [number, number][] }>;

          // Find lines that pass within 220km of this location (matching PostGIS orb)
          const nearby = findNearbyLines(geo, allLines);

          if (nearby.length > 0) {
            linesText = nearby.map(l => {
              const name = l.planet.charAt(0).toUpperCase() + l.planet.slice(1);
              return `${name} ${l.lineType}`;
            }).join(", ");
          }
        }
      }
    } catch { /* silent */ }

    editor.commands.insertContent({
      type: "placeCallout",
      attrs: {
        placeName: cityInput.trim(),
        lines: linesText,
        collapsed: false,
      },
      content: [{ type: "paragraph" }],
    });

    setLoading(false);
    setCityInput("");
    onClose();
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      handleInsert();
    }
    if (e.key === "Escape") onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-background-primary border-4 border-border-black shadow-[6px_6px_0px_0px_#0A0A0A] w-full max-w-sm p-6 flex flex-col gap-4">
        <h2 className="font-['Space_Grotesk'] font-bold uppercase text-lg">Add Place</h2>
        <p className="text-xs text-text-secondary">Enter a city name. Nearby ACG lines will be detected automatically.</p>

        <input
          type="text"
          value={cityInput}
          onChange={e => setCityInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="e.g. Sedona, Arizona"
          className="w-full border-2 border-border-black px-3 py-2 text-sm bg-background-primary placeholder:text-text-secondary focus:outline-none focus:border-accent-yellow"
          autoFocus
        />

        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} className="px-4 py-2 text-sm border-2 border-border-black bg-background-primary font-bold hover:bg-background-secondary">
            Cancel
          </button>
          <button
            onClick={handleInsert}
            disabled={!cityInput.trim() || loading}
            className="px-4 py-2 text-sm bg-accent-yellow text-text-primary border-2 border-border-black font-bold shadow-[2px_2px_0px_0px_#0A0A0A] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[1px_1px_0px_0px_#0A0A0A] transition-all disabled:opacity-50"
          >
            {loading ? "Looking up lines..." : "Insert"}
          </button>
        </div>
      </div>
    </div>
  );
}
