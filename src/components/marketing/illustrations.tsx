/**
 * Abstracted UI illustrations for the Features page.
 * These are styled divs that echo the actual app's neobrutalist patterns
 * without using real data or screenshots.
 */

const b = "border-2 border-border-black"; // shorthand for repeated border class

function TextLine({ w = "w-full", color = "bg-text-secondary/20" }: { w?: string; color?: string }) {
  return <div className={`h-2 ${w} ${color}`} />;
}

function TextBlock({ lines = 3 }: { lines?: number }) {
  const widths = ["w-full", "w-11/12", "w-4/5", "w-full", "w-3/4", "w-5/6"];
  return (
    <div className="space-y-1.5">
      {Array.from({ length: lines }).map((_, i) => (
        <TextLine key={i} w={widths[i % widths.length]} />
      ))}
    </div>
  );
}

/** Editor writing environment — bubble toolbar + slash command menu over prose */
export function EditorIllustration() {
  return (
    <div className="space-y-3">
      {/* Bubble toolbar */}
      <div className={`${b} bg-background-primary shadow-[4px_4px_0px_0px_#0A0A0A] inline-flex`}>
        {["B", "I", "S", "—", "1.", "H", "</>"].map((label, i) => (
          <div
            key={i}
            className={`px-2.5 py-1.5 text-[10px] font-bold text-text-secondary border-r-2 border-border-black last:border-r-0 ${
              i === 0 ? "bg-accent-yellow text-text-primary" : "hover:bg-background-secondary"
            }`}
          >
            {label}
          </div>
        ))}
        <div className="px-2.5 py-1.5 text-[10px] font-bold bg-accent-pink text-text-primary border-l-2 border-border-black">
          Save to Library
        </div>
      </div>

      {/* Prose with highlighted selection */}
      <div className="space-y-2 px-1">
        <div className="h-3 w-3/5 bg-text-primary/70" />
        <TextBlock lines={2} />
        {/* Selected text (highlighted) */}
        <div className="flex gap-1 items-center">
          <div className="h-2.5 w-2/3 bg-accent-yellow" />
          <div className="h-2 w-1/4 bg-text-secondary/20" />
        </div>
        <TextBlock lines={1} />
      </div>

      {/* Slash command menu */}
      <div className={`${b} bg-background-primary shadow-[6px_6px_0px_0px_#0A0A0A] w-48 overflow-hidden`}>
        <div className="px-2.5 py-1.5 text-[8px] text-text-secondary border-b border-border-black/30 bg-background-secondary font-bold">
          / commands
        </div>
        {[
          { icon: "◉", label: "Birth Chart", desc: "Inline natal wheel", active: false },
          { icon: "◫", label: "Astro Map", desc: "Regional ACG map", active: true },
          { icon: "⊞", label: "Planet Positions", desc: "Auto-gen table", active: false },
          { icon: "✦", label: "Interpretation", desc: "From your library", active: false },
        ].map((cmd, i) => (
          <div
            key={i}
            className={`flex items-center gap-2 px-2.5 py-1.5 border-b border-border-black/20 ${
              cmd.active ? "bg-accent-yellow" : ""
            }`}
          >
            <span className="text-[10px] text-text-secondary w-3 text-center">{cmd.icon}</span>
            <div>
              <div className="text-[9px] font-bold text-text-primary">{cmd.label}</div>
              <div className="text-[7px] text-text-secondary">{cmd.desc}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Natal chart wheel + planet table — chart upper-left, table bottom-right with overlap */
export function ChartIllustration() {
  return (
    <div className="relative">
      {/* Chart wheel — upper left, no block border */}
      <div className="w-4/5 p-2">
        <svg viewBox="0 0 200 200" className="w-full" aria-label="Natal chart wheel illustration">
          <circle cx="100" cy="100" r="90" fill="none" stroke="#0A0A0A" strokeWidth="1.5" />
          <circle cx="100" cy="100" r="75" fill="none" stroke="#0A0A0A" strokeWidth="1" />
          <circle cx="100" cy="100" r="45" fill="none" stroke="#0A0A0A" strokeWidth="0.5" />
          {/* House lines */}
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((angle) => {
            const rad = (angle * Math.PI) / 180;
            return (
              <line
                key={angle}
                x1={100 + 45 * Math.cos(rad)}
                y1={100 + 45 * Math.sin(rad)}
                x2={100 + 75 * Math.cos(rad)}
                y2={100 + 75 * Math.sin(rad)}
                stroke="#0A0A0A"
                strokeWidth="0.5"
              />
            );
          })}
          {/* Planet dots */}
          <circle cx="65" cy="55" r="4" fill="#FFD700" stroke="#0A0A0A" strokeWidth="1" />
          <circle cx="80" cy="42" r="3.5" fill="#C0C0C0" stroke="#0A0A0A" strokeWidth="1" />
          <circle cx="130" cy="60" r="3.5" fill="#FF6B9D" stroke="#0A0A0A" strokeWidth="1" />
          <circle cx="55" cy="120" r="3.5" fill="#FF6347" stroke="#0A0A0A" strokeWidth="1" />
          <circle cx="140" cy="130" r="4" fill="#DEB887" stroke="#0A0A0A" strokeWidth="1" />
          <circle cx="120" cy="150" r="3.5" fill="#D2B48C" stroke="#0A0A0A" strokeWidth="1" />
          {/* Aspect lines */}
          <line x1="65" y1="55" x2="140" y2="130" stroke="#00A8FF" strokeWidth="0.5" opacity="0.5" />
          <line x1="80" y1="42" x2="55" y2="120" stroke="#FF6B9D" strokeWidth="0.5" opacity="0.5" />
          <line x1="130" y1="60" x2="120" y2="150" stroke="#BD00FF" strokeWidth="0.5" opacity="0.5" />
        </svg>
      </div>

      {/* Planet table — bottom right, overlapping the chart */}
      <div className={`relative z-10 ${b} bg-background-primary shadow-[4px_4px_0px_0px_#0A0A0A] overflow-hidden text-[9px] w-3/5 ml-auto -mt-16`}>
        <div className="grid grid-cols-4 bg-background-secondary border-b-2 border-border-black font-bold px-2 py-1.5">
          <span>Planet</span><span>Sign</span><span>Degree</span><span>House</span>
        </div>
        {[
          { symbol: "☉", name: "Sun", color: "#FFD700", sign: "Virgo", deg: "6°04'" },
          { symbol: "☽", name: "Moon", color: "#C0C0C0", sign: "Virgo", deg: "21°12'" },
          { symbol: "☿", name: "Mercury", color: "#90EE90", sign: "Leo", deg: "20°42'" },
          { symbol: "♀", name: "Venus", color: "#FF6B9D", sign: "Virgo", deg: "26°55'" },
          { symbol: "♂", name: "Mars", color: "#FF6347", sign: "Scorpio", deg: "8°17'" },
        ].map((p, i) => (
          <div key={p.name} className={`grid grid-cols-4 px-2 py-1 border-b border-border-black/30 ${i % 2 === 1 ? "bg-background-secondary" : ""}`}>
            <span className="flex items-center gap-1">
              <span className="inline-block w-3 h-3 rounded-full border border-border-black text-center text-[7px] leading-3" style={{ backgroundColor: p.color }}>{p.symbol}</span>
              {p.name}
            </span>
            <span>{p.sign}</span>
            <span>{p.deg}</span>
            <span>{i + 3}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Map with ACG lines */
export function MapIllustration() {
  return (
    <div className={`${b} bg-[#1a1a2e] shadow-[4px_4px_0px_0px_#0A0A0A] overflow-hidden`}>
      {/* Dark map background with abstract landmasses */}
      <svg viewBox="0 0 400 200" className="w-full" aria-label="Astrocartography map illustration">
        <rect width="400" height="200" fill="#1a1a2e" />
        {/* Abstract land shapes */}
        <path d="M50,80 Q80,60 120,70 Q150,55 160,80 Q170,100 140,110 Q110,120 80,105 Q60,95 50,80" fill="#2a2a4e" />
        <path d="M200,40 Q240,30 280,50 Q300,65 290,90 Q270,100 250,95 Q220,85 210,60 Q205,45 200,40" fill="#2a2a4e" />
        <path d="M300,100 Q330,90 360,100 Q380,115 370,135 Q350,145 320,140 Q305,130 300,100" fill="#2a2a4e" />
        <path d="M30,130 Q60,120 90,130 Q100,145 80,155 Q50,160 35,145 Q30,140 30,130" fill="#2a2a4e" />
        {/* ACG lines — vertical curves across the map */}
        <path d="M120,0 Q125,100 115,200" fill="none" stroke="#FFD700" strokeWidth="1.5" opacity="0.8" />
        <path d="M180,0 Q175,100 185,200" fill="none" stroke="#FF6B9D" strokeWidth="1.5" opacity="0.8" />
        <path d="M250,0 Q255,100 245,200" fill="none" stroke="#00A8FF" strokeWidth="1.5" opacity="0.8" />
        <path d="M310,0 Q305,100 315,200" fill="none" stroke="#BD00FF" strokeWidth="1.5" opacity="0.8" />
        {/* Horizontal paran bands */}
        <line x1="0" y1="85" x2="400" y2="85" stroke="#00FF87" strokeWidth="0.5" opacity="0.4" strokeDasharray="4,4" />
        <line x1="0" y1="120" x2="400" y2="120" stroke="#FFE500" strokeWidth="0.5" opacity="0.4" strokeDasharray="4,4" />
        {/* City dots */}
        <circle cx="122" cy="78" r="2.5" fill="#FFE500" stroke="#0A0A0A" strokeWidth="0.5" />
        <circle cx="248" cy="55" r="2.5" fill="#FFE500" stroke="#0A0A0A" strokeWidth="0.5" />
        <circle cx="183" cy="130" r="2" fill="#FFFEF9" stroke="#0A0A0A" strokeWidth="0.5" />
        <circle cx="308" cy="105" r="2" fill="#FFFEF9" stroke="#0A0A0A" strokeWidth="0.5" />
      </svg>
      <div className="bg-background-primary px-3 py-1.5 border-t-2 border-border-black">
        <div className="h-2 w-24 bg-text-secondary/30" />
      </div>
    </div>
  );
}

/** Planet positions table */
export function TableIllustration() {
  const planets = [
    { symbol: "☉", name: "Sun", color: "#FFD700", sign: "Virgo", deg: "6°04'" },
    { symbol: "☽", name: "Moon", color: "#C0C0C0", sign: "Virgo", deg: "21°12'" },
    { symbol: "☿", name: "Mercury", color: "#90EE90", sign: "Leo", deg: "20°42'" },
    { symbol: "♀", name: "Venus", color: "#FF6B9D", sign: "Virgo", deg: "26°55'" },
    { symbol: "♂", name: "Mars", color: "#FF6347", sign: "Scorpio", deg: "8°17'" },
  ];
  return (
    <div className={`${b} bg-background-primary shadow-[4px_4px_0px_0px_#0A0A0A] overflow-hidden text-[9px]`}>
      {/* Header */}
      <div className="grid grid-cols-4 bg-background-secondary border-b-2 border-border-black font-bold px-2 py-1.5">
        <span>Planet</span><span>Sign</span><span>Degree</span><span>House</span>
      </div>
      {/* Rows */}
      {planets.map((p, i) => (
        <div key={p.name} className={`grid grid-cols-4 px-2 py-1 border-b border-border-black/30 ${i % 2 === 1 ? "bg-background-secondary" : ""}`}>
          <span className="flex items-center gap-1">
            <span className="inline-block w-3 h-3 rounded-full border border-border-black text-center text-[7px] leading-3" style={{ backgroundColor: p.color }}>{p.symbol}</span>
            {p.name}
          </span>
          <span>{p.sign}</span>
          <span>{p.deg}</span>
          <span>{i + 3}</span>
        </div>
      ))}
    </div>
  );
}

/** City intelligence — abstract Stonehenge + city callout */
export function CityIllustration() {
  return (
    <div className="relative">
      {/* Abstract Stonehenge — offset slightly right */}
      <div className="w-3/5 ml-8">
        <svg viewBox="0 0 200 120" className="w-full" aria-label="Abstract Stonehenge illustration">
          {/* No ground line — floating */}
          {/* Standing stones — uprights (outlined with bg fill) */}
          <rect x="30" y="45" width="14" height="55" fill="#FFFEF9" stroke="#0A0A0A" strokeWidth="2" rx="1" />
          <rect x="56" y="48" width="14" height="52" fill="#FFFEF9" stroke="#0A0A0A" strokeWidth="2" rx="1" />
          <rect x="85" y="42" width="16" height="58" fill="#FFFEF9" stroke="#0A0A0A" strokeWidth="2" rx="1" />
          <rect x="115" y="42" width="16" height="58" fill="#FFFEF9" stroke="#0A0A0A" strokeWidth="2" rx="1" />
          <rect x="144" y="48" width="14" height="52" fill="#FFFEF9" stroke="#0A0A0A" strokeWidth="2" rx="1" />
          <rect x="170" y="45" width="14" height="55" fill="#FFFEF9" stroke="#0A0A0A" strokeWidth="2" rx="1" />
          {/* Lintels — horizontal cap stones (outlined with bg fill) */}
          <rect x="27" y="38" width="46" height="10" fill="#FFFEF9" stroke="#0A0A0A" strokeWidth="2" rx="1" />
          <rect x="82" y="35" width="52" height="10" fill="#FFFEF9" stroke="#0A0A0A" strokeWidth="2" rx="1" />
          <rect x="141" y="38" width="46" height="10" fill="#FFFEF9" stroke="#0A0A0A" strokeWidth="2" rx="1" />
          {/* Sacred sparkle */}
          <text x="108" y="25" textAnchor="middle" fontSize="14" fill="#FFE500">✦</text>
          {/* Subtle ACG line passing through */}
          <line x1="108" y1="0" x2="108" y2="120" stroke="#FF6B9D" strokeWidth="1" opacity="0.4" strokeDasharray="3,3" />
        </svg>
      </div>

      {/* City callout card — overlapping from bottom-left */}
      <div className={`relative z-10 ${b} bg-background-primary shadow-[4px_4px_0px_0px_#0A0A0A] overflow-hidden w-5/6 mt-4`}>
        <div className="bg-background-secondary border-b-2 border-border-black px-3 py-2">
          <div className="text-[8px] font-bold text-text-secondary tracking-wider uppercase">Cities near Venus MC</div>
        </div>
        <div className="px-3 py-2">
          <div className="flex flex-wrap gap-x-1.5 gap-y-1 text-[9px] text-text-primary">
            <span className="font-bold"><span className="text-accent-yellow">✦</span> Stonehenge</span>
            <span className="text-text-secondary">,</span>
            <span className="font-bold"><span className="text-accent-yellow">✦</span> Glastonbury</span>
            <span className="text-text-secondary">,</span>
            <span>Bristol</span>
            <span className="text-text-secondary">,</span>
            <span>Cardiff</span>
            <span className="text-text-secondary">,</span>
            <span>Bath</span>
            <span className="text-text-secondary">,</span>
            <span>Birmingham</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Macro library table */
export function MacroLibraryIllustration() {
  const macros = [
    { title: "Sun-Pluto Paran", cat: "paran", key: "sun-pluto-paran" },
    { title: "Venus MC", cat: "planet_angle", key: "venus-mc" },
    { title: "Moon IC", cat: "planet_angle", key: "moon-ic" },
    { title: "Paran Crossings", cat: "paran", key: "paran-general" },
  ];
  return (
    <div className={`${b} bg-background-primary shadow-[4px_4px_0px_0px_#0A0A0A] overflow-hidden text-[9px]`}>
      {/* Header */}
      <div className="grid grid-cols-3 bg-accent-blue border-b-2 border-border-black font-bold px-2 py-1.5 text-text-primary">
        <span>Title</span><span>Category</span><span>Trigger Key</span>
      </div>
      {/* Rows */}
      {macros.map((m, i) => (
        <div key={m.key} className={`grid grid-cols-3 px-2 py-1.5 border-b border-border-black/30 ${i % 2 === 1 ? "bg-background-secondary" : ""} ${i === 0 ? "bg-accent-yellow" : ""}`}>
          <span className="font-bold">{m.title}</span>
          <span className="text-text-secondary">{m.cat}</span>
          <span className="font-mono text-text-secondary">{m.key}</span>
        </div>
      ))}
    </div>
  );
}

/** Combined Import & Publishing — two mini illustrations stacked */
export function ImportPublishIllustration() {
  return (
    <div className="space-y-4">
      {/* Import card — file upload with summary */}
      <div className={`${b} bg-background-primary shadow-[4px_4px_0px_0px_#0A0A0A] overflow-hidden`}>
        <div className="flex items-center gap-2 px-3 py-2 border-b-2 border-border-black bg-background-secondary">
          <span className="text-[9px] font-bold text-text-primary">Import</span>
        </div>
        <div className="px-3 py-2.5 space-y-2">
          {/* File drop zone */}
          <div className="border-2 border-dashed border-border-black/40 px-3 py-2.5 text-center">
            <div className="text-[9px] text-text-secondary">Drop .SFcht or .json</div>
          </div>
          {/* Summary banner */}
          <div className="bg-accent-green/30 border-2 border-border-black px-2 py-1.5 text-[8px]">
            <span className="font-bold">12 created</span>
            <span className="text-text-secondary"> &middot; 3 skipped</span>
          </div>
        </div>
      </div>

      {/* Published report — browser window */}
      <div className={`${b} bg-background-primary shadow-[4px_4px_0px_0px_#0A0A0A] overflow-hidden`}>
        <div className="flex items-center gap-2 px-3 py-1.5 border-b-2 border-border-black bg-background-secondary">
          <div className="flex gap-1">
            <div className="w-2 h-2 rounded-full bg-accent-pink border border-border-black" />
            <div className="w-2 h-2 rounded-full bg-accent-yellow border border-border-black" />
            <div className="w-2 h-2 rounded-full bg-accent-green border border-border-black" />
          </div>
          <div className={`flex-1 ${b} bg-background-primary px-2 py-0.5 text-[7px] text-text-secondary`}>
            starchart.app/r/a8f2c...
          </div>
          <div className={`px-1.5 py-0.5 text-[6px] font-bold bg-accent-yellow ${b}`}>PDF</div>
        </div>
        <div className="px-4 py-3 space-y-2" style={{ fontFamily: "Georgia, serif" }}>
          <div className="h-3.5 w-3/5 bg-text-primary/80" />
          <div className="h-1.5 w-16 bg-text-secondary/30" />
          <div className="border-t border-border-black/30 my-1" />
          <TextBlock lines={2} />
        </div>
      </div>
    </div>
  );
}
