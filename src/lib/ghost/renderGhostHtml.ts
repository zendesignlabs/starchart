import { absolutizeAssetUrls } from "@zendesignlabs/starchart-ghost";
import { renderNode } from "@/lib/renderNodes";

interface TipTapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TipTapNode[];
}

const HTML_CARD_BEGIN = "<!--kg-card-begin: html-->";
const HTML_CARD_END = "<!--kg-card-end: html-->";

const GHOST_COMPONENT_STYLES = `<style>
  /* Noto Sans Symbols 2 covers astrological codepoints (e.g. Pluto U+2BD3)
     that most Ghost theme fonts lack. Loaded with a narrow unicode-range so
     it kicks in only for those codepoints; everything else still inherits
     the theme's font. */
  @font-face {
    font-family: 'StarchartSymbols';
    font-style: normal;
    font-weight: 400;
    font-display: swap;
    src: url('https://fonts.gstatic.com/s/notosanssymbols2/v25/I_uyMoGduATTei9eI8daxVHDyfisHr71ypM.ttf') format('truetype');
    unicode-range: U+2640-2647, U+26B7, U+26B8, U+2BD3, U+2BD4-2BD7;
  }
  .starchart-ghost-card {
    margin: 1.75em 0;
    color: inherit;
    font-family: inherit;
    font-size: 0.95em;
    line-height: 1.45;
  }
  .starchart-ghost-card .planet-glyph {
    font-family: 'StarchartSymbols', sans-serif;
  }
  .starchart-ghost-card,
  .starchart-ghost-card * {
    box-sizing: border-box;
  }
  .starchart-ghost-card .macro-block-published {
    margin: 0 !important;
    color: inherit;
    font-family: inherit;
    font-size: 1em;
    line-height: inherit;
  }
  .starchart-ghost-card .macro-block-published > div:first-child {
    margin-bottom: 0.7em !important;
    color: color-mix(in srgb, currentColor 72%, transparent) !important;
    font-family: inherit !important;
    font-size: 0.72em !important;
    font-weight: 700 !important;
    letter-spacing: 0.06em !important;
    line-height: 1.35 !important;
  }
  .starchart-ghost-card [style*="font-size:1rem"],
  .starchart-ghost-card [style*="font-size: 1rem"] {
    font-size: 0.95em !important;
  }
  .starchart-ghost-card [style*="font-size:0.875rem"],
  .starchart-ghost-card [style*="font-size: 0.875rem"] {
    font-size: 0.86em !important;
  }
  .starchart-ghost-card [style*="font-size:1.5rem"],
  .starchart-ghost-card [style*="font-size: 1.5rem"] {
    font-size: 1.35em !important;
  }
  .starchart-ghost-card [style*="color:#3D3D3D"],
  .starchart-ghost-card [style*="color: #3D3D3D"] {
    color: color-mix(in srgb, currentColor 68%, transparent) !important;
  }
  .starchart-ghost-card .place-callout-header {
    display: inline-flex !important;
    align-items: center !important;
    gap: 0.35em !important;
    font-weight: 700 !important;
  }
  .starchart-ghost-card .place-callout-header svg {
    display: inline-block !important;
    width: 1em !important;
    min-width: 1em !important;
    max-width: 1em !important;
    height: 1em !important;
  }
  .starchart-ghost-card ul,
  .starchart-ghost-card ol {
    padding-left: 0 !important;
  }
  .starchart-ghost-card li,
  .starchart-ghost-card p,
  .starchart-ghost-card span,
  .starchart-ghost-card div {
    font-family: inherit;
  }
  @supports not (color: color-mix(in srgb, black 50%, transparent)) {
    .starchart-ghost-card .macro-block-published > div:first-child,
    .starchart-ghost-card [style*="color:#3D3D3D"],
    .starchart-ghost-card [style*="color: #3D3D3D"] {
      color: #606060 !important;
    }
  }
</style>`;

const COMPONENT_CARD_NODES = new Set([
  "mapBlock",
  "chartBlock",
  "cityCallout",
  "lineCallout",
  "placeCallout",
  "transitsBlock",
  "biwheelBlock",
  "aspectsBlock",
  "lunationBlock",
  "transitsToBlock",
]);

/**
 * Render a Starchart Writing for Ghost as modular HTML:
 * - regular prose stays regular HTML so Ghost can import it as editable cards
 * - Starchart-specific astrology widgets become separate HTML cards
 * - generated prose groups are flattened back into editable prose
 * - no Starchart global prose CSS is injected, so the Ghost theme keeps control
 */
export function renderGhostHtml(contentJson: unknown, assetBaseUrl: string): string {
  const doc = contentJson as { type?: string; content?: TipTapNode[] } | null;
  if (!doc || doc.type !== "doc") return "";

  const html = (doc.content ?? []).map(renderGhostTopLevelNode).join("\n");
  return absolutizeAssetUrls(html, assetBaseUrl);
}

function renderGhostTopLevelNode(node: TipTapNode): string {
  if (node.type === "proseOutputGroup") {
    return (node.content ?? []).map(renderGhostTopLevelNode).join("\n");
  }

  if (node.type === "macroBlock") {
    const snapshot = node.attrs?.contentSnapshot as { content?: TipTapNode[] } | undefined;
    if (snapshot?.content?.length) {
      return snapshot.content.map(renderGhostTopLevelNode).join("\n");
    }
  }

  if (node.type === "imageBlock") {
    return renderNode(node);
  }

  if (COMPONENT_CARD_NODES.has(node.type)) {
    return wrapHtmlCard(renderNode(node));
  }

  return renderNode(node);
}

function wrapHtmlCard(html: string): string {
  return [
    HTML_CARD_BEGIN,
    GHOST_COMPONENT_STYLES,
    `<div class="starchart-ghost-card">${html}</div>`,
    HTML_CARD_END,
  ].join("\n");
}
