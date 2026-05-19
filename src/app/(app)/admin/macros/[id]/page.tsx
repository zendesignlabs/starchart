"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Trash2, ChevronDown, ChevronRight } from "lucide-react";
import { Editor } from "@/components/editor/Editor";
import type { MacroCategory, MacroTags } from "@/types/macro";

const CATEGORIES: { value: MacroCategory; label: string }[] = [
  { value: "planet_line", label: "Planet Line" },
  { value: "angle", label: "Angle" },
  { value: "planet_angle", label: "Planet + Angle" },
  { value: "paran", label: "Paran" },
  { value: "houses", label: "House" },
  { value: "planet", label: "Planet" },
  { value: "sign", label: "Sign" },
  { value: "lunation", label: "Lunation" },
  { value: "foundations", label: "Foundations" },
];

const PHASES: { value: string; label: string }[] = [
  { value: "new", label: "New Moon" },
  { value: "waxing_crescent", label: "Waxing Crescent" },
  { value: "first_quarter", label: "First Quarter" },
  { value: "waxing_gibbous", label: "Waxing Gibbous" },
  { value: "full", label: "Full Moon" },
  { value: "waning_gibbous", label: "Waning Gibbous" },
  { value: "last_quarter", label: "Last Quarter" },
  { value: "waning_crescent", label: "Waning Crescent" },
];

const PLANETS = [
  { value: "Sun", label: "Sun" },
  { value: "Moon", label: "Moon" },
  { value: "Mercury", label: "Mercury" },
  { value: "Venus", label: "Venus" },
  { value: "Mars", label: "Mars" },
  { value: "Jupiter", label: "Jupiter" },
  { value: "Saturn", label: "Saturn" },
  { value: "Uranus", label: "Uranus" },
  { value: "Neptune", label: "Neptune" },
  { value: "Pluto", label: "Pluto" },
  { value: "Chiron", label: "Chiron" },
  { value: "NNode", label: "North Node" },
];
const ANGLES = ["AC", "DC", "MC", "IC"];
const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];

type MacroData = {
  id: string;
  title: string;
  category: string;
  triggerKey: string;
  tags: MacroTags | null;
  contentJson: unknown;
  updatedAt: string;
};

function generateKey(cat: MacroCategory, tags: MacroTags): string {
  const parts: string[] = [];
  switch (cat) {
    case "planet_line":
      if (tags.planet) parts.push(tags.planet.toLowerCase());
      parts.push("line");
      break;
    case "angle":
      if (tags.angle) parts.push(tags.angle.toLowerCase());
      break;
    case "planet_angle":
      if (tags.planet) parts.push(tags.planet.toLowerCase());
      if (tags.angle) parts.push(tags.angle.toLowerCase());
      break;
    case "paran":
      if (tags.planet_1) parts.push(tags.planet_1.toLowerCase());
      if (tags.planet_2) parts.push(tags.planet_2.toLowerCase());
      parts.push("paran");
      break;
    case "houses":
      if (tags.house) parts.push(`house-${tags.house.toLowerCase()}`);
      break;
    case "planet":
      if (tags.planet) parts.push(tags.planet.toLowerCase());
      break;
    case "sign":
      if (tags.sign) parts.push(tags.sign.toLowerCase());
      break;
    case "lunation":
      if (tags.phase) parts.push(tags.phase.toLowerCase());
      else parts.push("lunation");
      break;
  }
  if (tags.sign && cat !== "sign") parts.push(tags.sign.toLowerCase());
  return parts.filter(Boolean).join("-") || `macro-${Date.now().toString(36)}`;
}

export default function MacroEditorPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [macro, setMacro] = useState<MacroData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showOptional, setShowOptional] = useState(false);

  // Core fields
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<MacroCategory>("planet_angle");
  const [triggerKey, setTriggerKey] = useState("");
  const [keyManual, setKeyManual] = useState(false);

  // Scope fields (stored in tags)
  const [planet, setPlanet] = useState("");
  const [angle, setAngle] = useState("");
  const [planet1, setPlanet1] = useState("");
  const [planet2, setPlanet2] = useState("");
  const [phase, setPhase] = useState("");

  // Optional modifiers (stored in tags)
  const [sign, setSign] = useState("");
  const [house, setHouse] = useState("");
  const [tone, setTone] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/macros/${id}`);
        if (res.status === 404) { setNotFound(true); return; }
        if (!res.ok) throw new Error("Failed to fetch");
        const data: MacroData = await res.json();
        setMacro(data);
        setTitle(data.title);
        setCategory((data.category as MacroCategory) || "planet_angle");
        setTriggerKey(data.triggerKey);
        setKeyManual(true); // existing macros have a set key
        const t = (data.tags || {}) as MacroTags;
        setPlanet(t.planet || t.planets?.[0] || "");
        setAngle(t.angle || t.lineTypes?.[0] || "");
        setPlanet1(t.planet_1 || "");
        setPlanet2(t.planet_2 || "");
        setPhase(t.phase || "");
        setSign(t.sign || t.signs?.[0] || "");
        setHouse(t.house || t.houses?.[0] || "");
        setTone(t.tone || "");
        if (t.sign || t.house || t.tone) setShowOptional(true);
      } catch { setNotFound(true); }
      finally { setLoading(false); }
    }
    load();
  }, [id]);

  const buildTags = useCallback((): MacroTags => ({
    ...(planet ? { planet } : {}),
    ...(angle ? { angle } : {}),
    ...(planet1 ? { planet_1: planet1 } : {}),
    ...(planet2 ? { planet_2: planet2 } : {}),
    ...(phase ? { phase } : {}),
    ...(sign ? { sign } : {}),
    ...(house ? { house } : {}),
    ...(tone ? { tone } : {}),
  }), [planet, angle, planet1, planet2, phase, sign, house, tone]);

  const patchMacro = useCallback(
    async (updates: Record<string, unknown>) => {
      await fetch(`/api/macros/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
    },
    [id]
  );

  const save = useCallback(async () => {
    const tags = buildTags();
    const key = keyManual ? triggerKey : generateKey(category, tags);
    if (!keyManual) setTriggerKey(key);
    await patchMacro({ title, category, triggerKey: key, tags });
  }, [title, category, triggerKey, keyManual, buildTags, patchMacro]);

  // Auto-generate key when scope changes (unless manually overridden)
  useEffect(() => {
    if (!keyManual && macro) {
      const tags = buildTags();
      setTriggerKey(generateKey(category, tags));
    }
  }, [category, planet, angle, planet1, planet2, phase, sign, house, keyManual, macro, buildTags]);

  const handleDelete = useCallback(async () => {
    if (!confirm("Delete this macro? This cannot be undone.")) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/macros/${id}`, { method: "DELETE" });
      if (res.ok) router.push("/admin/macros");
    } catch { setIsDeleting(false); }
  }, [id, router]);

  if (loading) {
    return <div className="flex items-center justify-center h-full"><p className="text-text-secondary text-sm">Loading...</p></div>;
  }
  if (notFound || !macro) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4">
        <p className="text-text-secondary text-sm">Library entry not found.</p>
        <Link href="/admin/macros" className="text-text-primary font-bold underline text-sm">Back to Library</Link>
      </div>
    );
  }

  const inp = "w-full h-10 px-3 py-1 text-sm border-4 border-border-black bg-background-primary text-text-primary focus:outline-none focus:border-accent-yellow";
  const lbl = "block text-xs font-bold text-text-secondary mb-1 uppercase tracking-wider";

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-3 border-b-4 border-border-black bg-background-primary shrink-0">
        <div className="flex items-center gap-2 text-sm text-text-secondary">
          <Link href="/admin/macros" className="hover:text-text-primary font-medium">Library</Link>
          <span>/</span>
          <span className="text-text-primary font-bold">{title}</span>
        </div>
        <button
          onClick={handleDelete}
          disabled={isDeleting}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm border-2 border-border-black text-text-primary font-bold hover:bg-[#FF0000] hover:text-white hover:border-[#FF0000] transition-colors disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
          {isDeleting ? "Deleting..." : "Delete"}
        </button>
      </header>

      {/* Form */}
      <div className="shrink-0 px-6 py-4 border-b-4 border-border-black bg-background-secondary overflow-y-auto" style={{ maxHeight: '45vh' }}>
        <div className="max-w-[720px] mx-auto flex flex-col gap-4">

          {/* ─── CORE ─── */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={lbl}>Category</label>
              <select value={category} onChange={e => { setCategory(e.target.value as MacroCategory); setKeyManual(false); }} onBlur={save} className={inp}>
                {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label className={lbl}>Key</label>
              <input
                type="text"
                value={triggerKey}
                onChange={e => { setTriggerKey(e.target.value); setKeyManual(true); }}
                onBlur={save}
                className={`${inp} font-mono`}
                placeholder="auto-generated"
              />
            </div>
            <div>
              <label className={lbl}>Title</label>
              <input type="text" value={title} onChange={e => setTitle(e.target.value)} onBlur={save} className={inp} placeholder="Interpretation title" />
            </div>
          </div>

          {/* ─── SCOPE (category-aware) ─── */}
          <div className="flex gap-3">
            {(category === "planet_line" || category === "planet_angle" || category === "planet") && (
              <div className="flex-1">
                <label className={lbl}>Planet</label>
                <select value={planet} onChange={e => setPlanet(e.target.value)} onBlur={save} className={inp}>
                  <option value="">Select...</option>
                  {PLANETS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </div>
            )}
            {(category === "angle" || category === "planet_angle") && (
              <div className="flex-1">
                <label className={lbl}>Angle</label>
                <select value={angle} onChange={e => setAngle(e.target.value)} onBlur={save} className={inp}>
                  <option value="">Select...</option>
                  {ANGLES.map(a => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
            )}
            {category === "sign" && (
              <div className="flex-1">
                <label className={lbl}>Sign</label>
                <select value={sign} onChange={e => setSign(e.target.value)} onBlur={save} className={inp}>
                  <option value="">Select...</option>
                  {SIGNS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            )}
            {category === "lunation" && (
              <div className="flex-1">
                <label className={lbl}>Phase</label>
                <select value={phase} onChange={e => setPhase(e.target.value)} onBlur={save} className={inp}>
                  <option value="">Select...</option>
                  {PHASES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </div>
            )}
            {category === "paran" && (
              <>
                <div className="flex-1">
                  <label className={lbl}>Planet 1</label>
                  <select value={planet1} onChange={e => setPlanet1(e.target.value)} onBlur={save} className={inp}>
                    <option value="">Select...</option>
                    {PLANETS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                </div>
                <div className="flex-1">
                  <label className={lbl}>Planet 2</label>
                  <select value={planet2} onChange={e => setPlanet2(e.target.value)} onBlur={save} className={inp}>
                    <option value="">Select...</option>
                    {PLANETS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                </div>
              </>
            )}
          </div>

          {/* ─── OPTIONAL MODIFIERS ─── */}
          <button
            type="button"
            onClick={() => setShowOptional(!showOptional)}
            className="flex items-center gap-1 text-xs text-text-secondary hover:text-text-primary font-bold uppercase tracking-wider"
          >
            {showOptional ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            Optional Modifiers
          </button>
          {showOptional && (
            <div className="grid grid-cols-3 gap-3">
              {category !== "sign" && (
                <div>
                  <label className={lbl}>Sign</label>
                  <select value={sign} onChange={e => setSign(e.target.value)} onBlur={save} className={inp}>
                    <option value="">—</option>
                    {SIGNS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className={lbl}>House</label>
                <input type="text" value={house} onChange={e => setHouse(e.target.value)} onBlur={save} className={inp} placeholder="1st, 7th" />
              </div>
              <div>
                <label className={lbl}>Tone</label>
                <input type="text" value={tone} onChange={e => setTone(e.target.value)} onBlur={save} className={inp} placeholder="e.g. positive" />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Editor — the interpretation body */}
      <div className="flex-1 overflow-hidden">
        <Editor
          reportId={macro.id}
          initialContent={macro.contentJson ?? { type: "doc", content: [] }}
          initialUpdatedAt={macro.updatedAt}
          mode="macro"
        />
      </div>
    </div>
  );
}
