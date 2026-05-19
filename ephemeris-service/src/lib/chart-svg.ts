import { JSDOM } from 'jsdom';
import type { ChartData, AspectEntry } from '../types.js';

/** "NNode" → "North Node"; otherwise return as-is. */
function planetLabel(name: string): string {
  if (name === 'NNode') return 'North Node';
  if (name === 'SNode') return 'South Node';
  return name;
}

/**
 * Inject `<title>{planet}</title>` into each planet group inside `parent` so
 * browsers render a native hover tooltip with the planet's plain-English name.
 * Group ids look like "{rootId}-radix-planets-Sun" — we read the trailing
 * segment after the last "-" to derive the label.
 */
function injectPlanetTitles(parent: Element | null, doc: Document) {
  if (!parent) return;
  // Direct child <g> elements are the planet glyph wrappers; ids end in -<Name>.
  // JSDOM doesn't support `:scope >` SVG selectors, so we iterate children.
  for (const el of Array.from(parent.children)) {
    if (el.tagName.toLowerCase() !== 'g') continue;
    const id = el.getAttribute('id') ?? '';
    const dash = id.lastIndexOf('-');
    if (dash === -1) continue;
    const name = id.slice(dash + 1);
    if (!name) continue;
    // Skip if a <title> is already present
    let hasTitle = false;
    for (const child of Array.from(el.children)) {
      if (child.tagName.toLowerCase() === 'title') { hasTitle = true; break; }
    }
    if (hasTitle) continue;
    const title = doc.createElementNS('http://www.w3.org/2000/svg', 'title');
    title.textContent = planetLabel(name);
    el.insertBefore(title, el.firstChild);
    // Make the whole glyph footprint hoverable. `pointer-events="bounding-box"`
    // covers Chrome/Safari (SVG2). For Firefox + max reliability, flip every
    // inner path's fill="none" to fill="transparent" so the closed interior
    // becomes a real hit target with no visual change.
    el.setAttribute('pointer-events', 'bounding-box');
    el.setAttribute('style', `${el.getAttribute('style') ?? ''}cursor:help;`.replace(/^;/, ''));
    el.querySelectorAll('path').forEach((p) => {
      if (p.getAttribute('fill') === 'none') p.setAttribute('fill', 'transparent');
    });
  }
}

// Co-Star–style: minimal, grayscale, readable. No overlays; main aspect lines emphasized.
const COSTAR_SETTINGS = {
  // NOTE: keys must match astrochart's Settings type (settings.ts).
  // Light inner houses ring; dark outer zodiac ring.
  COLOR_BACKGROUND: '#ffffff',
  POINTS_COLOR: '#777777',
  SIGNS_COLOR: '#f5f5f5',
  CIRCLE_COLOR: '#555555',
  LINE_COLOR: '#777777',
  SYMBOL_AXIS_FONT_COLOR: '#777777',
  CUSPS_FONT_COLOR: '#777777',
  MARGIN: 50,
  PADDING: 18,
  SYMBOL_SCALE: 1.0,
  POINTS_TEXT_SIZE: 0,
  SHOW_DIGNITIES_TEXT: false,
  CUSPS_STROKE: 0.8,
  CIRCLE_STRONG: 1.2,
  // Dark outer ring where sign labels sit
  COLORS_SIGNS: Array(12).fill('#111111'),
  // Replace zodiac glyphs with text labels (e.g. "ARIES")
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  CUSTOM_SYMBOL_FN: (name: string, x: number, y: number, context: any) => {
    const signNames = [
      'Aries',
      'Taurus',
      'Gemini',
      'Cancer',
      'Leo',
      'Virgo',
      'Libra',
      'Scorpio',
      'Sagittarius',
      'Capricorn',
      'Aquarius',
      'Pisces',
    ];

    if (signNames.includes(name)) {
      // Draw sign names along the outer arc, rotated tangentially for readability.
      const label = name.toUpperCase();
      const cx = context.width / 2;
      const cy = context.height / 2;
      const dx = x - cx;
      const dy = y - cy;
      const angleRad = Math.atan2(dy, dx);
      const angleDeg = (angleRad * 180) / Math.PI;

      const textEl = context.text(label, x, y, '11', COSTAR_SETTINGS.SIGNS_COLOR);
      textEl.setAttribute('text-anchor', 'middle');
      // Rotate text so its baseline roughly follows the circle (tangential)
      textEl.setAttribute(
        'transform',
        `translate(${-(x * (COSTAR_SETTINGS.SYMBOL_SCALE - 1))},${-(y * (COSTAR_SETTINGS.SYMBOL_SCALE - 1))}) ` +
          `scale(${COSTAR_SETTINGS.SYMBOL_SCALE}) rotate(${angleDeg + 90},${x},${y})`
      );
      return textEl;
    }

    // Fall back to built-in symbol rendering for planets/axes/cusps
    return null as unknown as Element;
  },
};

const ASPECT_DEGREES: Record<string, number> = {
  conjunction: 0,
  semisextile: 30,
  semisquare: 45,
  sextile: 60,
  square: 90,
  trine: 120,
  sesquiquadrate: 135,
  quincunx: 150,
  opposition: 180,
};

/** Map our aspect entries + positions to astrochart FormedAspect[] for drawing aspect lines. */
function toFormedAspects(
  aspects: AspectEntry[],
  positions: ChartData['positions']
): Array<{
  point: { name: string; position: number };
  toPoint: { name: string; position: number };
  aspect: { name: string; degree: number; color: string; orbit: number };
  precision: string;
}> {
  const byName = new Map(positions.map((p) => [p.name, p.longitude]));
  const mainAspectColor = '#f5f5f5';
  return aspects.map((a) => {
    const pos1 = byName.get(a.planet1) ?? 0;
    const pos2 = byName.get(a.planet2) ?? 0;
    const degree = ASPECT_DEGREES[a.type] ?? 0;
    return {
      point: { name: a.planet1, position: pos1 },
      toPoint: { name: a.planet2, position: pos2 },
      aspect: { name: a.type, degree, color: mainAspectColor, orbit: 8 },
      precision: Math.abs(a.orb).toFixed(4),
    };
  });
}

// @astrodraw/astrochart is a browser-only UMD bundle that accesses the DOM at
// instantiation time. We must provision a JSDOM environment AND set global.self
// (UMD root) before importing the module. Dynamic import lets ESM's cache
// handle the actual module load after globals are in place.
export async function generateNatalSVG(chartData: ChartData): Promise<string> {
  const dom = new JSDOM('<!DOCTYPE html><html><body><div id="paper"></div></body></html>');
  const g = global as Record<string, unknown>;
  g['document'] = dom.window.document;
  g['window'] = dom.window;
  g['self'] = dom.window;

  try {
    // Dynamic import after globals are set; module is cached on subsequent calls.
    // @astrodraw/astrochart is a CJS/UMD bundle — Chart may be under .default or
    // directly on the module namespace depending on bundler/runtime.
    const pkg = await import('@astrodraw/astrochart');
    type ChartConstructor = new (id: string, w: number, h: number, settings?: object) => { radix: (data: { planets: Record<string, number[]>; cusps: number[] }) => void };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyPkg = pkg as any;
    const Chart: ChartConstructor =
      anyPkg.Chart ??
      anyPkg.default?.Chart ??
      anyPkg['module.exports']?.Chart;

    const chart = new Chart('paper', 600, 600, COSTAR_SETTINGS);

    const planets: Record<string, number[]> = {};
    for (const pos of chartData.positions) {
      planets[pos.name] = [pos.longitude];
    }

    const radix = chart.radix({ planets, cusps: chartData.houses.cusps }) as unknown as {
      aspects: (custom?: unknown) => void;
    };
    // Pass our computed aspects (majors + minors) explicitly — overrides
    // astrochart's internal aspect detection so the wheel matches the
    // Active Aspects table 1:1.
    radix.aspects(toFormedAspects(chartData.aspects, chartData.positions));

    const svgEl = dom.window.document.getElementById('paper')?.querySelector('svg');

    // Post-process aspect lines for styling:
    // - Positive aspects (trine, sextile) thicker solid lines
    // - Challenging aspects (square, opposition) dashed lines
    if (svgEl) {
      const rootId = svgEl.id || 'paper-astrology';
      const aspectsGroup = svgEl.querySelector(`#${rootId}-aspects`);
      if (aspectsGroup) {
        const strong = new Set(['trine', 'sextile']);
        const challenging = new Set(['square', 'opposition']);
        const minor = new Set(['semisextile', 'semisquare', 'sesquiquadrate', 'quincunx']);

        aspectsGroup.querySelectorAll('line').forEach((line) => {
          const kind = line.getAttribute('data-name') ?? '';
          // Uniform dark-gray color for all aspect lines
          line.setAttribute('stroke', '#777777');
          if (strong.has(kind)) {
            line.setAttribute('stroke-width', '2.2');
            line.removeAttribute('stroke-dasharray');
          } else if (challenging.has(kind)) {
            line.setAttribute('stroke-width', '1.4');
            line.setAttribute('stroke-dasharray', '4 3');
          } else if (minor.has(kind)) {
            line.setAttribute('stroke-width', '0.9');
            line.setAttribute('stroke-dasharray', '1 3');
          }
        });

      }

      // Force planets and MC/AC/DC/IC angle markers to same dark gray as aspect lines
      const pointsColor = '#777777';
      const applyPointsColor = (parent: Element | null) => {
        if (!parent) return;
        parent.querySelectorAll('path, line').forEach((el) => {
          el.setAttribute('stroke', pointsColor);
          el.setAttribute('fill', 'none');
        });
        parent.querySelectorAll('text').forEach((el) => {
          el.setAttribute('fill', pointsColor);
          el.setAttribute('stroke', 'none');
        });
      };
      applyPointsColor(svgEl.querySelector(`#${rootId}-radix-planets`));
      applyPointsColor(svgEl.querySelector(`#${rootId}-radix-axis`));

      // Hover tooltips: native <title> on each planet glyph.
      injectPlanetTitles(
        svgEl.querySelector(`#${rootId}-radix-planets`),
        dom.window.document as unknown as Document
      );
    }

    const svgElFinal = dom.window.document.getElementById('paper')?.querySelector('svg');
    return svgElFinal?.outerHTML ?? '';
  } finally {
    // Clean up globals to avoid state leakage between requests
    delete g['document'];
    delete g['window'];
    delete g['self'];
  }
}

/**
 * Biwheel: natal radix as the inner frame (natal angles drawn), transit planets
 * in the outer ring. Mirrors generateNatalSVG's JSDOM/UMD bootstrap.
 */
export async function generateBiwheelSVG(
  natal: ChartData,
  transit: ChartData
): Promise<string> {
  const dom = new JSDOM('<!DOCTYPE html><html><body><div id="paper"></div></body></html>');
  const g = global as Record<string, unknown>;
  g['document'] = dom.window.document;
  g['window'] = dom.window;
  g['self'] = dom.window;

  try {
    const pkg = await import('@astrodraw/astrochart');
    type ChartConstructor = new (id: string, w: number, h: number, settings?: object) => {
      radix: (data: { planets: Record<string, number[]>; cusps: number[] }) => {
        aspects: () => void;
        transit: (data: { planets: Record<string, number[]>; cusps: number[] }) => { aspects: (custom: unknown) => void };
      };
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyPkg = pkg as any;
    const Chart: ChartConstructor =
      anyPkg.Chart ??
      anyPkg.default?.Chart ??
      anyPkg['module.exports']?.Chart;

    // Biwheel-specific settings: bigger margin so the outer transit-planet
    // symbols (drawn outside the radix outer ring) don't kiss the SVG edge.
    const BIWHEEL_SETTINGS = { ...COSTAR_SETTINGS, MARGIN: 90, PADDING: 24 };
    const chart = new Chart('paper', 700, 700, BIWHEEL_SETTINGS);

    const natalPlanets: Record<string, number[]> = {};
    for (const pos of natal.positions) natalPlanets[pos.name] = [pos.longitude];
    const transitPlanets: Record<string, number[]> = {};
    for (const pos of transit.positions) transitPlanets[pos.name] = [pos.longitude];

    const radix = chart.radix({ planets: natalPlanets, cusps: natal.houses.cusps });
    radix.aspects();
    // Outer ring: transit planets. Cusps required by the API; natal cusps keep
    // the visual frame consistent with the radix wheel.
    radix.transit({ planets: transitPlanets, cusps: natal.houses.cusps });

    const svgEl = dom.window.document.getElementById('paper')?.querySelector('svg');

    if (svgEl) {
      const rootId = svgEl.id || 'paper-astrology';
      const aspectsGroup = svgEl.querySelector(`#${rootId}-aspects`);
      if (aspectsGroup) {
        const strong = new Set(['trine', 'sextile']);
        const challenging = new Set(['square', 'opposition']);
        const minor = new Set(['semisextile', 'semisquare', 'sesquiquadrate', 'quincunx']);
        aspectsGroup.querySelectorAll('line').forEach((line) => {
          const kind = line.getAttribute('data-name') ?? '';
          line.setAttribute('stroke', '#777777');
          if (strong.has(kind)) {
            line.setAttribute('stroke-width', '2.2');
            line.removeAttribute('stroke-dasharray');
          } else if (challenging.has(kind)) {
            line.setAttribute('stroke-width', '1.4');
            line.setAttribute('stroke-dasharray', '4 3');
          } else if (minor.has(kind)) {
            line.setAttribute('stroke-width', '0.9');
            line.setAttribute('stroke-dasharray', '1 3');
          }
        });
      }

      const pointsColor = '#777777';
      const transitPointsColor = '#444444'; // darker so outer ring reads distinct
      const applyColor = (parent: Element | null, color: string) => {
        if (!parent) return;
        parent.querySelectorAll('path, line').forEach((el) => {
          el.setAttribute('stroke', color);
          el.setAttribute('fill', 'none');
        });
        parent.querySelectorAll('text').forEach((el) => {
          el.setAttribute('fill', color);
          el.setAttribute('stroke', 'none');
        });
      };
      applyColor(svgEl.querySelector(`#${rootId}-radix-planets`), pointsColor);
      applyColor(svgEl.querySelector(`#${rootId}-radix-axis`), pointsColor);
      applyColor(svgEl.querySelector(`#${rootId}-transit-planets`), transitPointsColor);

      // Hover tooltips for both rings of the biwheel.
      const doc = dom.window.document as unknown as Document;
      injectPlanetTitles(svgEl.querySelector(`#${rootId}-radix-planets`), doc);
      injectPlanetTitles(svgEl.querySelector(`#${rootId}-transit-planets`), doc);
    }

    const svgElFinal = dom.window.document.getElementById('paper')?.querySelector('svg');
    return svgElFinal?.outerHTML ?? '';
  } finally {
    delete g['document'];
    delete g['window'];
    delete g['self'];
  }
}
