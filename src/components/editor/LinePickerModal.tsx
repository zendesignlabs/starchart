"use client";

import { useState, useEffect, useMemo } from "react";
import type { Editor } from "@tiptap/core";

interface AcgLine {
  planet: string;
  lineType: string;
  coordinates: [number, number][];
  color: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  editor: Editor;
  personId: string | null;
}

const PLANET_SYMBOLS: Record<string, string> = {
  sun: "☉", moon: "☽", mercury: "☿", venus: "♀", mars: "♂",
  jupiter: "♃", saturn: "♄", uranus: "♅", neptune: "♆", pluto: "⯓",
  chiron: "⚷", nnode: "☊",
};

export function LinePickerModal({ isOpen, onClose, editor, personId }: Props) {
  const [lines, setLines] = useState<AcgLine[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<AcgLine | null>(null);
  const [fetchingCities, setFetchingCities] = useState(false);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    if (!isOpen || !personId) return;
    setLoading(true);
    setSelected(null);
    setFilter("");
    fetch(`/api/maps/lines/${personId}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.lines) setLines(data.lines);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isOpen, personId]);

  const filteredLines = useMemo(() => {
    const q = filter.toLowerCase().trim();
    if (!q) return lines;
    return lines.filter(l =>
      l.planet.toLowerCase().includes(q) ||
      l.lineType.toLowerCase().includes(q)
    );
  }, [lines, filter]);

  if (!isOpen) return null;

  async function handleInsert() {
    if (!selected) return;
    setFetchingCities(true);

    let cityNames: string[] = [];
    try {
      const res = await fetch("/api/cities/near-line", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queryType: "acg-line", coordinates: selected.coordinates }),
      });
      if (res.ok) {
        const data = await res.json();
        type City = { name: string; country: string; isSpiritualSite: boolean; population: number };
        type Cluster = { cities: City[] };
        const clusters: Cluster[] = data.clusters || [];

        // Pick top city from each cluster first (geographic diversity),
        // then fill remaining slots from other cities in each cluster
        const topPerCluster: City[] = [];
        const remaining: City[] = [];
        for (const cluster of clusters) {
          const sorted = [...cluster.cities].sort((a, b) => {
            if (a.isSpiritualSite && !b.isSpiritualSite) return -1;
            if (!a.isSpiritualSite && b.isSpiritualSite) return 1;
            return (b.population ?? 0) - (a.population ?? 0);
          });
          if (sorted.length > 0) topPerCluster.push(sorted[0]);
          remaining.push(...sorted.slice(1));
        }
        const picked = [...topPerCluster, ...remaining].slice(0, 10);
        cityNames = picked.map(c =>
          c.isSpiritualSite ? `✦ ${c.name}, ${c.country}` : `${c.name}, ${c.country}`
        );
      }
    } catch { /* silent */ }

    editor.commands.insertContent({
      type: "lineCallout",
      attrs: {
        planet: selected.planet,
        lineType: selected.lineType,
        cities: cityNames.join(" · "),
        collapsed: false,
      },
      content: [{ type: "paragraph" }],
    });

    setFetchingCities(false);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-background-primary border-4 border-border-black shadow-[6px_6px_0px_0px_#0A0A0A] w-full max-w-xs p-5 flex flex-col gap-3" style={{ maxHeight: 'min(70vh, 480px)' }}>
        <h2 className="font-['Space_Grotesk'] font-bold uppercase text-sm shrink-0">Select ACG Line</h2>

        {loading ? (
          <p className="text-sm text-text-secondary">Loading lines...</p>
        ) : !personId ? (
          <p className="text-sm text-text-secondary">No person linked to this report.</p>
        ) : lines.length === 0 ? (
          <p className="text-sm text-text-secondary">No ACG lines found. Calculate chart first.</p>
        ) : (
          <>
          <input
            type="text"
            value={filter}
            onChange={e => setFilter(e.target.value)}
            placeholder="Filter lines..."
            className="w-full border-2 border-border-black px-2 py-1 text-xs bg-background-primary placeholder:text-text-secondary focus:outline-none focus:border-accent-yellow shrink-0"
          />
          <ul className="flex-1 min-h-0 overflow-y-auto space-y-0.5">
            {filteredLines.length === 0 ? (
              <li className="text-xs text-text-secondary py-2 px-3">No match</li>
            ) : filteredLines.map(line => {
              const key = `${line.planet}-${line.lineType}`;
              const isSelected = selected?.planet === line.planet && selected?.lineType === line.lineType;
              const sym = PLANET_SYMBOLS[line.planet.toLowerCase()] || "";
              const name = line.planet.charAt(0).toUpperCase() + line.planet.slice(1);
              return (
                <li
                  key={key}
                  onClick={() => setSelected(line)}
                  className={`flex items-center gap-3 px-3 py-2 cursor-pointer transition-colors ${
                    isSelected ? "bg-accent-yellow" : "hover:bg-background-secondary"
                  }`}
                >
                  <span style={{ color: line.color }} className="text-lg">{sym}</span>
                  <span className="text-sm font-bold text-text-primary">{name} {line.lineType}</span>
                </li>
              );
            })}
          </ul>
          </>
        )}

        <div className="flex justify-end gap-3 pt-2 shrink-0">
          <button onClick={onClose} className="px-4 py-2 text-sm border-2 border-border-black bg-background-primary font-bold hover:bg-background-secondary">
            Cancel
          </button>
          <button
            onClick={handleInsert}
            disabled={!selected || fetchingCities}
            className="px-4 py-2 text-sm bg-accent-yellow text-text-primary border-2 border-border-black font-bold shadow-[2px_2px_0px_0px_#0A0A0A] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[1px_1px_0px_0px_#0A0A0A] transition-all disabled:opacity-50"
          >
            {fetchingCities ? "Loading cities..." : "Insert"}
          </button>
        </div>
      </div>
    </div>
  );
}
