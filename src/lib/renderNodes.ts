import type { MapState } from '@/types/map'
import { DateTime } from 'luxon'

interface TipTapNode {
  type: string
  attrs?: Record<string, any>
  content?: TipTapNode[]
  text?: string
  marks?: Array<{ type: string; attrs?: Record<string, any> }>
}

export function renderNodes(contentJson: unknown): string {
  const doc = contentJson as { type: string; content?: TipTapNode[] }
  if (!doc || doc.type !== 'doc') return ''
  return (doc.content ?? []).map(renderNode).join('')
}

// ─── Planet data (shared with editor LineCalloutView) ─────────────────────────

const PLANET_SYMBOLS: Record<string, string> = {
  sun: '☉', moon: '☽', mercury: '☿', venus: '♀', mars: '♂',
  jupiter: '♃', saturn: '♄', uranus: '♅', neptune: '♆', pluto: '⯓', chiron: '⚷',
  nnode: '☊',
}

const PLANET_COLORS: Record<string, string> = {
  sun: '#FFD700', moon: '#C0C0C0', mercury: '#90EE90', venus: '#FF6B9D',
  mars: '#FF6347', jupiter: '#DEB887', saturn: '#D2B48C', uranus: '#40E0D0',
  neptune: '#9370DB', pluto: '#8B4513', chiron: '#888', nnode: '#888',
}

// ─── Node renderers ───────────────────────────────────────────────────────────

export function renderNode(node: TipTapNode): string {
  switch (node.type) {
    // ── Standard TipTap/StarterKit nodes ────────────────────────────────────
    case 'paragraph':
      return `<p>${renderInline(node.content ?? [])}</p>`

    case 'heading': {
      const level = node.attrs?.level ?? 2
      return `<h${level}>${renderInline(node.content ?? [])}</h${level}>`
    }

    case 'bulletList':
      return `<ul>${(node.content ?? []).map(renderNode).join('')}</ul>`

    case 'orderedList':
      return `<ol>${(node.content ?? []).map(renderNode).join('')}</ol>`

    case 'listItem':
      return `<li>${(node.content ?? []).map(renderNode).join('')}</li>`

    case 'blockquote':
      return `<blockquote>${(node.content ?? []).map(renderNode).join('')}</blockquote>`

    case 'codeBlock': {
      const lang = node.attrs?.language ? ` class="language-${esc(node.attrs.language)}"` : ''
      return `<pre><code${lang}>${esc(textContent(node))}</code></pre>`
    }

    case 'table':
      return `<div class="table-scroll-wrapper"><table>${(node.content ?? []).map(renderNode).join('')}</table></div>`

    case 'tableRow':
      return `<tr>${(node.content ?? []).map(renderNode).join('')}</tr>`

    case 'tableHeader':
      return `<th>${(node.content ?? []).map(renderNode).join('')}</th>`

    case 'tableCell':
      return `<td>${(node.content ?? []).map(renderNode).join('')}</td>`

    case 'horizontalRule':
      return '<hr />'

    case 'hardBreak':
      return '<br />'

    case 'text':
      return renderText(node)

    // ── Custom block nodes ───────────────────────────────────────────────────
    case 'mapBlock':
      return renderMapBlock(node)

    case 'chartBlock':
      return renderChartBlock(node)

    case 'imageBlock':
      return renderImageBlock(node)

    case 'macroBlock':
      return renderMacroBlock(node)

    case 'cityCallout':
      return renderCityCallout(node)

    case 'lineCallout':
      return renderLineCallout(node)

    case 'placeCallout':
      return renderPlaceCallout(node)

    case 'proseOutputGroup':
      return renderProseOutputGroup(node)

    case 'transitsBlock':
      return renderTransitsBlock(node)

    case 'biwheelBlock':
      return renderBiwheelBlock(node)

    case 'aspectsBlock':
      return renderAspectsBlock(node)

    case 'lunationBlock':
      return renderLunationBlock(node)

    case 'transitsToBlock':
      return renderTransitsToBlock(node)

    default:
      // Unknown node — log but don't break the render
      console.warn('[renderNodes] unknown node type:', node.type)
      return (node.content ?? []).map(renderNode).join('')
  }
}

// ─── Inline content (text + marks) ───────────────────────────────────────────

function renderInline(nodes: TipTapNode[]): string {
  return nodes.map(renderNode).join('')
}

function renderText(node: TipTapNode): string {
  let html = esc(node.text ?? '')
  for (const mark of (node.marks ?? []).slice().reverse()) {
    switch (mark.type) {
      case 'bold':    html = `<strong>${html}</strong>`; break
      case 'italic':  html = `<em>${html}</em>`; break
      case 'strike':  html = `<s>${html}</s>`; break
      case 'code':    html = `<code>${html}</code>`; break
      case 'highlight': html = `<mark>${html}</mark>`; break
      case 'link': {
        const href = esc(mark.attrs?.href ?? '')
        const rel = mark.attrs?.target === '_blank' ? ' rel="noopener noreferrer"' : ''
        const target = mark.attrs?.target ? ` target="${esc(mark.attrs.target)}"` : ''
        html = `<a href="${href}"${target}${rel}>${html}</a>`
        break
      }
    }
  }
  return html
}

// ─── Custom block renderers ───────────────────────────────────────────────────

function renderMapBlock(node: TipTapNode): string {
  const mapState = node.attrs?.mapState as MapState | null
  const staticImage = mapState?.staticImage
  if (!staticImage) {
    return '<div class="map-block my-6" style="height:300px;border:4px solid #0A0A0A;display:flex;align-items:center;justify-content:center;color:#3D3D3D;font-size:0.875rem">Map (not yet generated)</div>'
  }
  const mapStateJson = JSON.stringify(mapState).replace(/'/g, '&#39;')
  const caption = node.attrs?.caption
  return `
    <div class="map-block my-6">
      <img src="${esc(staticImage.url)}" width="${staticImage.width}" height="${staticImage.height}" alt="Astrocartography map" style="width:100%;max-height:500px;object-fit:cover" />
      <button class="explore-btn" style="display:block;margin-top:0.5rem;font-size:0.75rem;color:#3D3D3D;text-decoration:underline;background:none;border:none;cursor:pointer;padding:0;font-weight:500" data-mapstate='${mapStateJson}'>
        Explore interactively →
      </button>
      ${caption ? `<p class="block-caption">${esc(caption)}</p>` : ''}
    </div>`
}

function renderChartBlock(node: TipTapNode): string {
  const personId = node.attrs?.personId
  const caption = node.attrs?.caption
  const chartLabel = node.attrs?.chartLabel
  const chartDataAt = node.attrs?.chartDataAt
  const chartBirthUTC = node.attrs?.chartBirthUTC
  const chartLat = node.attrs?.chartLat
  const chartLng = node.attrs?.chartLng

  let imgSrc: string | null = null
  let downloadName = 'chart.svg'
  let altText = 'Astrological chart'

  if (chartBirthUTC && chartLat !== null && chartLat !== undefined && chartLng !== null && chartLng !== undefined) {
    const params = new URLSearchParams({
      birthUTC: String(chartBirthUTC),
      lat: String(chartLat),
      lng: String(chartLng),
    })
    imgSrc = `/api/charts/svg?${params.toString()}`
    downloadName = 'solar-return-chart.svg'
    altText = chartLabel || 'Solar return chart'
  } else if (personId) {
    const version = chartDataAt ? `?v=${encodeURIComponent(String(chartDataAt))}` : ''
    imgSrc = `/api/people/${esc(personId)}/chart-svg${version}`
    downloadName = 'natal-chart.svg'
    altText = chartLabel || 'Natal chart'
  }

  if (!imgSrc) return '<div style="color:#3D3D3D;font-size:0.875rem;margin:1.5rem 0">Chart not available</div>'

  return `
    <div class="chart-block my-6" style="text-align:center">
      <a href="${imgSrc}" download="${downloadName}" title="Tap to save chart" style="display:inline-block;max-width:100%">
        <img src="${imgSrc}" width="600" height="600" style="margin:0 auto;width:100%;max-width:600px;height:auto" alt="${esc(altText)}" />
      </a>
      ${chartLabel ? `<p style="text-align:center;font-size:0.875rem;font-weight:700;margin-top:0.5rem">${esc(chartLabel)}</p>` : ''}
      ${caption ? `<p class="block-caption">${esc(caption)}</p>` : ''}
    </div>`
}

function renderImageBlock(node: TipTapNode): string {
  const { src, alt, caption } = node.attrs ?? {}
  if (!src) return ''
  return `
    <figure class="my-6" style="text-align:center">
      <img src="${esc(src)}" alt="${esc(alt ?? '')}" style="width:100%;object-fit:contain;max-height:600px;display:inline-block" />
      ${caption ? `<figcaption class="block-caption">${esc(caption)}</figcaption>` : ''}
    </figure>`
}

function renderMacroBlock(node: TipTapNode): string {
  const contentSnapshot = node.attrs?.contentSnapshot as { content?: TipTapNode[] } | null
  const title = node.attrs?.title ?? 'Macro'
  const innerNodes = contentSnapshot?.content ?? []
  return `<div class="macro-block my-6"><div class="macro-header"><span>Interpretation:</span><span>${esc(title)}</span></div><div class="macro-content">${innerNodes.map(renderNode).join('')}</div></div>`
}

function renderLineCallout(node: TipTapNode): string {
  const planet = node.attrs?.planet || ''
  const lineType = node.attrs?.lineType || ''
  const cities = node.attrs?.cities || ''
  const planetKey = planet.toLowerCase()
  const sym = PLANET_SYMBOLS[planetKey] || ''
  const color = PLANET_COLORS[planetKey] || '#888'
  const name = planet.charAt(0).toUpperCase() + planet.slice(1)

  return `<div style="margin:0.75rem 0"><div class="line-callout-header"><span class="planet-glyph" style="color:${color};font-size:2.25rem;line-height:1;min-width:2.5rem;text-align:center;display:inline-block">${sym}</span> <span>${esc(name)} ${esc(lineType)} Line</span></div>${cities ? `<div class="line-callout-cities">Cities: ${esc(cities)}</div>` : ''}<div class="line-callout-body">${children(node)}</div></div>`
}

function renderPlaceCallout(node: TipTapNode): string {
  const placeName = node.attrs?.placeName || ''
  const lines = node.attrs?.lines || ''

  return `<div style="margin:0.75rem 0"><div class="place-callout-header"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3D3D3D" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg> <span>${esc(placeName)}</span></div>${lines ? `<div class="place-callout-lines">Lines: ${esc(lines)}</div>` : ''}<div class="place-callout-body">${children(node)}</div></div>`
}

function renderProseOutputGroup(node: TipTapNode): string {
  return `<div class="prose-output-group">${children(node)}</div>`
}

function renderCityCallout(node: TipTapNode): string {
  const { cities = [], lineLabel, lineType } = node.attrs ?? {}
  const cityHtml = (cities as any[]).map((c: any) =>
    c.isSpiritualSite
      ? `<span style="color:#8B6914;font-weight:500">✦ ${esc(c.name)}</span>`
      : `<span>${esc(c.name)}</span>`
  ).join(', ')
  return `
    <div class="city-callout">
      <div style="color:#3D3D3D;margin-bottom:0.5rem;font-weight:700">Cities near ${esc(lineLabel ?? '')} ${esc(lineType ?? '')}</div>
      <div>${cityHtml || '<span style="color:#3D3D3D;font-style:italic">No cities listed</span>'}</div>
    </div>`
}

// ─── Macro block renderers (Phase 10 — frozen-at-insertion) ──────────────────
//
// These mirror the editor NodeView output for the 4 macro nodes. Renderers are
// pure HTML strings; no React, no NodeView APIs. Date formatting uses UTC since
// the published page has no concept of the reader's local timezone.

const ASPECT_LABELS: Record<string, string> = {
  conjunction: 'conjunct',
  opposition: 'opposite',
  square: 'square',
  trine: 'trine',
  sextile: 'sextile',
  semisextile: 'semi-sextile',
  semisquare: 'semi-square',
  sesquiquadrate: 'sesquiquadrate',
  quincunx: 'quincunx',
}

const PLANET_LABELS: Record<string, string> = {
  sun: 'Sun', moon: 'Moon', mercury: 'Mercury', venus: 'Venus', mars: 'Mars',
  jupiter: 'Jupiter', saturn: 'Saturn', uranus: 'Uranus', neptune: 'Neptune',
  pluto: 'Pluto', chiron: 'Chiron', north_node: 'North Node',
}

const SIGN_LABELS: Record<string, string> = {
  aries: 'Aries', taurus: 'Taurus', gemini: 'Gemini', cancer: 'Cancer',
  leo: 'Leo', virgo: 'Virgo', libra: 'Libra', scorpio: 'Scorpio',
  sagittarius: 'Sagittarius', capricorn: 'Capricorn', aquarius: 'Aquarius',
  pisces: 'Pisces',
}

function formatMomentUTC(utc: string | null | undefined): string {
  if (!utc) return ''
  try {
    return DateTime.fromISO(utc, { zone: 'utc' }).toFormat('LLLL d, yyyy · h:mm a') + ' UTC'
  } catch {
    return utc
  }
}

/**
 * Format a frozen UTC moment in the writer's pinned IANA timezone (e.g., "America/New_York").
 * Falls back to UTC when timezone is null/undefined or invalid (older blocks pre-Phase-12).
 */
function formatMomentInZone(utc: string | null | undefined, timezone: string | null | undefined): string {
  if (!utc) return ''
  if (!timezone) return formatMomentUTC(utc)
  try {
    const dt = DateTime.fromISO(utc, { zone: 'utc' }).setZone(timezone)
    if (!dt.isValid) return formatMomentUTC(utc)
    return dt.toFormat('LLLL d, yyyy · h:mm a ZZZZ')
  } catch {
    return formatMomentUTC(utc)
  }
}

function macroHeader(label: string): string {
  return `<div style="font-size:0.75rem;font-weight:700;color:#3D3D3D;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:0.5rem">${label}</div>`
}

function macroWrapper(inner: string): string {
  return `<div class="macro-block-published" style="margin:1.5rem 0">${inner}</div>`
}

function renderTransitsBlock(node: TipTapNode): string {
  const momentUTC = node.attrs?.momentUTC as string | null
  const timezone = (node.attrs?.timezone as string | null | undefined) ?? null
  const location = node.attrs?.location as { name?: string } | null
  const svg = node.attrs?.svg as string | null
  const moment = formatMomentInZone(momentUTC, timezone)
  const locPart = location?.name ? ` · ${esc(location.name)}` : ''
  const header = macroHeader(`Transits — ${esc(moment)}${locPart}`)
  // Trust the SVG: it's generated by our own ephemeris service via /svg.
  // We bake at insertion time so a published reader sees the exact wheel
  // the writer saw — no live recomputation.
  const body = svg
    ? `<div class="transits-svg" style="margin:0 auto;max-width:600px">${svg}</div>`
    : '<p style="color:#3D3D3D;font-style:italic;font-size:0.875rem">Chart unavailable.</p>'
  return macroWrapper(header + body)
}

function renderBiwheelBlock(node: TipTapNode): string {
  const momentUTC = node.attrs?.momentUTC as string | null
  const timezone = (node.attrs?.timezone as string | null | undefined) ?? null
  const location = node.attrs?.location as { name?: string } | null
  const personName = (node.attrs?.personName as string | null) ?? ''
  const label = (node.attrs?.label as string | null) ?? ''
  const svg = node.attrs?.svg as string | null
  const moment = formatMomentInZone(momentUTC, timezone)
  const subject = personName ? `${esc(personName)} × ` : ''
  const locPart = location?.name ? ` · ${esc(location.name)}` : ''
  const header = macroHeader(label ? esc(label) : `Biwheel — ${subject}${esc(moment)}${locPart}`)
  const body = svg
    ? `<div class="biwheel-svg" style="margin:0 auto;max-width:700px">${svg}</div>`
    : '<p style="color:#3D3D3D;font-style:italic;font-size:0.875rem">Chart unavailable.</p>'
  return `<div class="macro-block-published" style="margin:1.5rem 0">${header}${body}</div>`
}

function renderAspectsBlock(node: TipTapNode): string {
  const momentUTC = node.attrs?.momentUTC as string | null
  const timezone = (node.attrs?.timezone as string | null | undefined) ?? null
  const location = node.attrs?.location as { name?: string } | null
  const data = node.attrs?.data as {
    aspects?: { planetA: string; planetB: string; type: string; orb: number; applying: boolean }[]
  } | null
  const displayConfig = node.attrs?.displayConfig as { orb?: number; showMinors?: boolean } | null
  const aspects = (data?.aspects ?? []).slice().sort((a, b) => a.orb - b.orb)
  const moment = formatMomentInZone(momentUTC, timezone)
  const locPart = location?.name ? ` · ${esc(location.name)}` : ''
  const orbPart = typeof displayConfig?.orb === 'number' ? ` · orb ${displayConfig.orb}°` : ''
  const minorPart = displayConfig?.showMinors ? ' (incl. minors)' : ''
  const header = macroHeader(`Aspects — ${esc(moment)}${locPart}${orbPart}${minorPart}`)

  const body = aspects.length === 0
    ? '<p style="color:#3D3D3D;font-style:italic;font-size:0.875rem">No aspects within orb at this moment.</p>'
    : `<ul style="list-style:none;padding:0;margin:0;font-variant-numeric:tabular-nums">${
        aspects.map((a) => {
          const pa = PLANET_LABELS[a.planetA] ?? a.planetA
          const pb = PLANET_LABELS[a.planetB] ?? a.planetB
          const type = ASPECT_LABELS[a.type] ?? a.type
          return `<li style="font-size:1rem;padding:2px 0">${esc(pa)} ${esc(type)} ${esc(pb)} · ${a.orb.toFixed(2)}° ${a.applying ? 'applying' : 'separating'}</li>`
        }).join('')
      }</ul>`
  return macroWrapper(header + body)
}

function renderLunationBlock(node: TipTapNode): string {
  const timezone = (node.attrs?.timezone as string | null | undefined) ?? null
  const data = node.attrs?.data as {
    previousNew?: { utc: string; sign: string; degree: number }
    nextFull?: { utc: string; sign: string; degree: number }
    nextNew?: { utc: string; sign: string; degree: number }
    currentPhase?: { name: string; glyph?: string }
  } | null
  const header = macroHeader('Lunation cycle')
  const phaseRow = data?.currentPhase
    ? `<div style="display:flex;align-items:baseline;gap:0.5rem;margin-bottom:0.5rem"><span style="font-size:1.5rem">${esc(data.currentPhase.glyph ?? '🌒')}</span><span style="font-weight:700">${esc(data.currentPhase.name)}</span></div>`
    : ''
  const eventRow = (event: { utc: string; sign: string; degree: number } | undefined, label: string) => {
    if (!event) return ''
    const sign = SIGN_LABELS[event.sign] ?? event.sign
    return `<div style="display:flex;flex-wrap:wrap;align-items:baseline;column-gap:0.75rem;row-gap:0.125rem;padding:2px 0"><span style="color:#3D3D3D;font-size:0.875rem;min-width:8rem">${esc(label)}</span><span style="font-size:0.875rem;font-variant-numeric:tabular-nums">${esc(formatMomentInZone(event.utc, timezone))} · ${esc(sign)} ${event.degree.toFixed(1)}°</span></div>`
  }
  const events = [
    eventRow(data?.previousNew, 'Previous new'),
    eventRow(data?.nextFull, 'Next full'),
    eventRow(data?.nextNew, 'Next new'),
  ].join('')
  return macroWrapper(header + phaseRow + events)
}

function renderTransitsToBlock(node: TipTapNode): string {
  const personName = (node.attrs?.personName as string) || ''
  const momentUTC = node.attrs?.momentUTC as string | null
  const timezone = (node.attrs?.timezone as string | null | undefined) ?? null
  const cachedData = node.attrs?.cachedData as {
    aspects?: { transiting: string; natal: string; type: string; orb: number; applying: boolean; natalHouse?: number }[]
  } | null
  const aspects = cachedData?.aspects ?? []
  const moment = formatMomentInZone(momentUTC, timezone)
  const header = macroHeader(`Transits to ${esc(personName)} · ${esc(moment)}`)
  const body = aspects.length === 0
    ? '<p style="color:#3D3D3D;font-style:italic;font-size:0.875rem">No aspects within orb.</p>'
    : `<div style="display:flex;flex-direction:column;gap:0.125rem">${
        aspects.map((a) => {
          const t = PLANET_LABELS[a.transiting] ?? a.transiting
          const n = PLANET_LABELS[a.natal] ?? a.natal
          const type = ASPECT_LABELS[a.type] ?? a.type
          const housePart = a.natalHouse !== undefined ? ` · house ${a.natalHouse}` : ''
          return `<div style="display:flex;flex-wrap:wrap;align-items:baseline;column-gap:0.75rem;row-gap:0.125rem;padding:2px 0"><span style="font-size:0.875rem;font-variant-numeric:tabular-nums;min-width:12rem">${esc(t)} ${esc(type)} ${esc(n)}</span><span style="color:#3D3D3D;font-size:0.875rem;font-variant-numeric:tabular-nums">${a.orb.toFixed(2)}° ${a.applying ? 'applying' : 'separating'}${esc(housePart)}</span></div>`
        }).join('')
      }</div>`
  return macroWrapper(header + body)
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function children(node: TipTapNode): string {
  return (node.content ?? []).map(renderNode).join('')
}

function textContent(node: TipTapNode): string {
  if (node.text) return node.text
  return (node.content ?? []).map(textContent).join('')
}
