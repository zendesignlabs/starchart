/**
 * Shared inline styles for published reports and writings.
 * Mirrors the editor's ProseMirror styling from globals.css so that
 * the published output looks identical to the editor (WYSIWYG).
 */
const proseStyles = `
  /* ── Typography ────────────────────────────────────────── */
  /* Noto Sans Symbols 2 fallback for astrological codepoints (Pluto U+2BD3
     etc.) the body fonts don't cover. --font-symbols is set on <html> by
     the root layout; we add it to every font-family chain so the published
     surface resolves the same glyphs the editor does. */
  .prose {
    font-family: var(--font-inter), var(--font-symbols), 'Inter', sans-serif;
    font-size: 1rem;
    font-weight: 500;
    line-height: 1.7;
    color: #0A0A0A;
  }
  .prose .planet-glyph {
    font-family: var(--font-symbols), var(--font-inter), 'Inter', sans-serif;
  }
  .prose h1, .prose h2, .prose h3, .prose h4 {
    font-weight: 700;
    color: #0A0A0A;
  }
  .prose h1 {
    font-size: 2.25rem;
    line-height: 1.2;
    margin-top: 2rem;
    margin-bottom: 0.75rem;
  }
  .prose h2 {
    font-size: 1.75rem;
    line-height: 1.25;
    margin-top: 1.75rem;
    margin-bottom: 0.5rem;
  }
  .prose h3 {
    font-size: 1.375rem;
    line-height: 1.3;
    margin-top: 1.5rem;
    margin-bottom: 0.375rem;
  }
  .prose h4 {
    font-size: 1.125rem;
    line-height: 1.4;
    margin-top: 1.25rem;
    margin-bottom: 0.25rem;
  }
  .prose p, .prose li {
    font-family: var(--font-inter), var(--font-symbols), 'Inter', sans-serif;
    font-weight: 500;
  }

  /* ── Links ─────────────────────────────────────────────── */
  .prose a {
    color: #00A8FF;
    text-decoration: underline;
  }

  /* ── Blockquote ────────────────────────────────────────── */
  .prose blockquote {
    border-left: 4px solid #FFE500;
    padding-left: 1.25rem;
    margin: 1.5rem 0;
    color: #3D3D3D;
    font-style: italic;
  }

  /* ── Lists ─────────────────────────────────────────────── */
  .prose ul {
    list-style-type: disc;
    padding-left: 1.5rem;
    margin: 1rem 0;
  }
  .prose ol {
    list-style-type: decimal;
    padding-left: 1.5rem;
    margin: 1rem 0;
  }
  .prose li {
    margin-bottom: 0.25rem;
  }

  /* ── Code ──────────────────────────────────────────────── */
  .prose code {
    background-color: #F5F3E7;
    padding: 0.125rem 0.375rem;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.875em;
    border: 1px solid #0A0A0A;
  }
  .prose pre {
    background-color: #F5F3E7;
    border: 2px solid #0A0A0A;
    padding: 1rem;
    margin: 1.5rem 0;
    overflow-x: auto;
  }
  .prose pre code {
    background: none;
    border: none;
    padding: 0;
  }

  /* ── Horizontal rule ───────────────────────────────────── */
  .prose hr {
    border: none;
    border-top: 4px solid #0A0A0A;
    margin: 2rem 0;
  }

  /* ── Tables ────────────────────────────────────────────── */
  .prose table {
    border-collapse: collapse;
    border: 4px solid #0A0A0A;
    margin: 1.5rem 0;
    width: 100%;
  }
  .prose th {
    background-color: #F5F3E7;
    border: 2px solid #0A0A0A;
    padding: 0.5rem 0.75rem;
    text-align: left;
    font-weight: 700;
    font-size: 0.875rem;
  }
  .prose td {
    border: 2px solid #0A0A0A;
    padding: 0.5rem 0.75rem;
    font-size: 0.875rem;
  }
  .prose tr:nth-child(even) td {
    background-color: #F5F3E7;
  }

  /* ── Highlight ─────────────────────────────────────────── */
  .prose mark {
    background-color: #FFE500;
    padding: 0.125rem 0.25rem;
  }

  /* ── Map block ─────────────────────────────────────────── */
  .prose .map-block img {
    border: 4px solid #0A0A0A;
    border-radius: 0;
    box-shadow: 6px 6px 0px 0px #0A0A0A;
  }

  /* ── Chart block ───────────────────────────────────────── */
  .prose .chart-block img {
    border-radius: 0;
    width: 100%;
    max-width: 600px;
    height: auto;
  }
  .prose .chart-block a {
    text-decoration: none;
    color: inherit;
  }

  /* ── Image block ───────────────────────────────────────── */
  .prose figure img {
    border-radius: 0;
  }

  /* ── Macro block ───────────────────────────────────────── */
  .prose .macro-block {
    border: 4px solid #0A0A0A;
    border-left: 4px solid #0A0A0A;
    padding: 0;
    box-shadow: 4px 4px 0px 0px #0A0A0A;
  }
  .prose .macro-block .macro-header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.375rem 0.75rem;
    background-color: #FFE500;
    border-bottom: 4px solid #0A0A0A;
    font-size: 0.75rem;
    font-weight: 700;
  }
  .prose .macro-block .macro-content {
    padding: 1rem;
  }

  /* ── Line callout ──────────────────────────────────────── */
  .prose .line-callout-header {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    font-weight: 700;
  }
  .prose .line-callout-cities {
    padding-left: 2rem;
    margin-top: 0.25rem;
    color: #3D3D3D;
  }
  .prose .line-callout-body {
    padding-left: 2rem;
    margin-top: 0.5rem;
  }

  /* ── Place callout ─────────────────────────────────────── */
  .prose .place-callout-header {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    font-weight: 700;
  }
  .prose .place-callout-lines {
    padding-left: 2rem;
    margin-top: 0.25rem;
    color: #3D3D3D;
  }
  .prose .place-callout-body {
    padding-left: 2rem;
    margin-top: 0.5rem;
  }

  /* ── City callout ──────────────────────────────────────── */
  .prose .city-callout {
    border: 2px solid #0A0A0A;
    border-radius: 0;
    background-color: #F5F3E7;
    padding: 1rem;
    margin: 1rem 0;
  }

  /* ── Captions ──────────────────────────────────────────── */
  .prose .block-caption {
    text-align: center;
    font-size: 0.875rem;
    color: #3D3D3D;
    font-weight: 500;
    margin-top: 0.5rem;
  }

  /* ── Mobile responsive typography ─────────────────────── */
  @media (max-width: 639px) {
    .prose h1 { font-size: 1.75rem; }
    .prose h2 { font-size: 1.375rem; }
    .prose h3 { font-size: 1.125rem; }
  }

  /* ── Table scroll wrapper (added by renderNodes) ─────── */
  .prose .table-scroll-wrapper {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    margin: 1.5rem 0;
  }
  .prose .table-scroll-wrapper table {
    margin: 0;
  }

  /* ── Print / PDF ───────────────────────────────────────── */
  @media print {
    .no-print { display: none !important; }
    .explore-btn { display: none !important; }
  }
  .pdf-mode .no-print { display: none !important; }
  .pdf-mode .explore-btn { display: none !important; }
  .pdf-mode { font-family: 'Georgia', 'Palatino Linotype', 'Book Antiqua', Palatino, serif; }
  .pdf-mode h1 { font-size: 2rem; margin-bottom: 0.5rem; }
  .pdf-mode h2 { font-size: 1.5rem; margin-top: 2rem; margin-bottom: 0.5rem; }
  .pdf-mode h3 { font-size: 1.25rem; margin-top: 1.5rem; margin-bottom: 0.25rem; }
  .pdf-mode p { line-height: 1.7; margin-bottom: 1rem; }
`;

const exportStyles = proseStyles.replace(/\.prose/g, ".starchart-export");

export const publishedProseStyles = `${proseStyles}
${exportStyles}`;
