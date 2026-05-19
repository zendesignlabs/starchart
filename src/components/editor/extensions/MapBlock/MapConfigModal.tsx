'use client'
import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { AcgLine, MapState, PinnedLabel, ParanLine } from '@/types/map'

function maptilerStyleUrl(baseStyle: string): string {
  const styleId = baseStyle.startsWith('mapbox://')
    ? baseStyle.includes('dark') ? 'dataviz-dark'
      : baseStyle.includes('light') ? 'dataviz'
      : baseStyle.includes('satellite') ? 'hybrid'
      : baseStyle.includes('outdoor') ? 'outdoor'
      : 'dataviz-dark'
    : baseStyle
  return `https://api.maptiler.com/maps/${styleId}/style.json?key=${process.env.NEXT_PUBLIC_MAPTILER_KEY}`
}

const PLANET_SYMBOLS: Record<string, string> = {
  sun: '☉', moon: '☽', mercury: '☿', venus: '♀', mars: '♂',
  jupiter: '♃', saturn: '♄', uranus: '♅', neptune: '♆', pluto: '⯓',
  chiron: '⚷', nnode: '☊',
}

const PLANET_COLORS: Record<string, string> = {
  sun: '#FFD700', moon: '#C0C0C0', mercury: '#90EE90', venus: '#FFB6C1',
  mars: '#FF6347', jupiter: '#DEB887', saturn: '#D2B48C', uranus: '#40E0D0',
  neptune: '#9370DB', pluto: '#8B4513',
}

function toParanLine(hit: { chartPoint1: string; paranType1: string; chartPoint2: string; paranType2: string; latitude: number; orb?: number }): ParanLine {
  const planetKey = hit.chartPoint1.toLowerCase()
  const color = PLANET_COLORS[planetKey] ?? '#FFFFFF'
  const dashed = hit.paranType1 === 'Culminate' || hit.paranType1 === 'AntiCulm'
              || hit.paranType2 === 'Culminate' || hit.paranType2 === 'AntiCulm'
  return {
    planet: hit.chartPoint1,
    planet2: hit.chartPoint2,
    paranType1: hit.paranType1,
    paranType2: hit.paranType2,
    latitude: hit.latitude,
    orb: hit.orb ?? 0,
    color,
    dashed,
  }
}

function buildParanLabel(line: ParanLine): string {
  const latAbs = Math.abs(line.latitude).toFixed(1)
  const latDir = line.latitude >= 0 ? 'N' : 'S'
  return `${line.planet} ${line.paranType1} / ${line.planet2} ${line.paranType2} · Orb: ${line.orb.toFixed(2)}° · Lat: ${latAbs}°${latDir}`
}

interface LineTooltip { x: number; y: number; label: string; color: string }

const BASE_STYLES = [
  { label: 'Dark', value: 'dataviz-dark' },
  { label: 'Light', value: 'dataviz' },
  { label: 'Satellite', value: 'hybrid' },
  { label: 'Outdoors', value: 'outdoor' },
]

const ANGULARITIES = ['AC', 'DC', 'MC', 'IC']

function buildLabel(line: { planet: string; lineType: string }) {
  const sym = PLANET_SYMBOLS[line.planet.toLowerCase()] || ''
  const name = line.planet.charAt(0).toUpperCase() + line.planet.slice(1)
  return `${sym} ${name} ${line.lineType}`
}

interface MapConfigModalProps {
  isOpen: boolean
  onClose: () => void
  mapState: MapState
  onApply: (updated: MapState, capturedImage: Blob | null) => void
  personId?: string | null
}

export function MapConfigModal({ isOpen, onClose, mapState, onApply, personId }: MapConfigModalProps) {
  const [draft, setDraft] = useState<MapState>(mapState)
  const [filter, setFilter] = useState('')
  const [linesLoaded, setLinesLoaded] = useState(false)
  const [paranLoading, setParanLoading] = useState(false)
  const [paranCalculating, setParanCalculating] = useState(false)
  const [tooltip, setTooltip] = useState<LineTooltip | null>(null)
  const [pinnedLabels, setPinnedLabels] = useState<PinnedLabel[]>(mapState.pinnedLabels ?? [])
  const [locationSearch, setLocationSearch] = useState('')
  const [searching, setSearching] = useState(false)
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)

  // Attach hover tooltip + click-to-pin handlers to a line layer
  const attachLineHandlers = useCallback((map: maplibregl.Map, layerId: string, line: AcgLine) => {
    const label = buildLabel(line)

    map.on('mousemove', layerId, (e) => {
      map.getCanvas().style.cursor = 'pointer'
      setTooltip({ x: e.point.x, y: e.point.y, label, color: line.color })
    })
    map.on('mouseleave', layerId, () => {
      map.getCanvas().style.cursor = ''
      setTooltip(null)
    })

    // Click to pin/unpin a label at this location
    map.on('click', layerId, (e) => {
      const lngLat: [number, number] = [e.lngLat.lng, e.lngLat.lat]
      setPinnedLabels(prev => {
        // If there's already a pin for this line, remove it (toggle off)
        const existing = prev.findIndex(p => p.planet === line.planet && p.lineType === line.lineType)
        if (existing >= 0) {
          return prev.filter((_, i) => i !== existing)
        }
        // Otherwise pin at the clicked location
        return [...prev, {
          planet: line.planet,
          lineType: line.lineType,
          lngLat,
          label,
          color: line.color,
        }]
      })
    })
  }, [])

  // Add line layer for an ACG line. Layered: invisible wide hit layer first
  // (12px stroke, transparent) so hover/click targets are easy to land, then
  // the visible styled line on top. Mirrors the paran-line layering.
  function addAcgLayer(map: maplibregl.Map, line: AcgLine, opacity: number) {
    const sourceId = `acg-${line.planet}-${line.lineType}`
    const hitLayerId = `${sourceId}-hit`
    if (!map.getSource(sourceId)) {
      map.addSource(sourceId, {
        type: 'geojson',
        data: {
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: line.coordinates },
          properties: {},
        },
      })
    }
    if (!map.getLayer(sourceId)) {
      map.addLayer({
        id: hitLayerId,
        type: 'line',
        source: sourceId,
        paint: {
          'line-color': 'transparent',
          'line-width': 12,
          'line-opacity': 0,
        },
      })
      map.addLayer({
        id: sourceId,
        type: 'line',
        source: sourceId,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': line.color,
          'line-width': line.weight,
          'line-dasharray': line.dashed ? [2, 2] : [1, 0],
          'line-opacity': opacity,
        },
      })
      attachLineHandlers(map, hitLayerId, line)
    }
  }

  // Re-add all visible line layers (e.g. after style change clears layers)
  function readdVisibleLayers(map: maplibregl.Map, lines: AcgLine[], opacity: number) {
    lines.filter(l => l.visible).forEach(line => {
      addAcgLayer(map, line, opacity)
    })
  }

  // Add a paran line as a horizontal GeoJSON LineString at the exact latitude
  function addParanLayer(map: maplibregl.Map, line: ParanLine, index: number, opacity: number) {
    const sourceId = `paran-${index}-${line.planet}-${line.planet2}-${line.paranType1}-${line.paranType2}`
    if (!map.getSource(sourceId)) {
      map.addSource(sourceId, {
        type: 'geojson',
        data: {
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: [[-180, line.latitude], [180, line.latitude]] },
          properties: {
            label: buildParanLabel(line),
            color: line.color,
          },
        },
      })
    }
    if (!map.getLayer(sourceId)) {
      // Invisible wide hit area for hover detection
      const hitLayerId = `${sourceId}-hit`
      map.addLayer({
        id: hitLayerId,
        type: 'line',
        source: sourceId,
        paint: {
          'line-color': 'transparent',
          'line-width': 12,
          'line-opacity': 0,
        },
      })
      // Visible styled line
      map.addLayer({
        id: sourceId,
        type: 'line',
        source: sourceId,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': line.color,
          'line-width': 1.5,
          'line-dasharray': line.dashed ? [2, 2] : [1, 0],
          'line-opacity': opacity,
        },
      })

      // Hover tooltip — attached to the wide hit layer for easy targeting
      map.on('mousemove', hitLayerId, (e) => {
        map.getCanvas().style.cursor = 'crosshair'
        const label = (e.features?.[0]?.properties?.label as string | undefined) ?? buildParanLabel(line)
        const color = (e.features?.[0]?.properties?.color as string | undefined) ?? line.color
        setTooltip({ x: e.point.x, y: e.point.y, label, color })
      })
      map.on('mouseleave', hitLayerId, () => {
        map.getCanvas().style.cursor = ''
        setTooltip(null)
      })
    }
  }

  // Re-add paran layers after a style change clears all layers
  function readdParanLayers(map: maplibregl.Map, paranLines: ParanLine[] | undefined, showParans: boolean | undefined, opacity: number) {
    if (!showParans || !paranLines) return
    paranLines.forEach((line, i) => addParanLayer(map, line, i, opacity))
  }

  useEffect(() => {
    if (isOpen) {
      setDraft(mapState)
      setPinnedLabels(mapState.pinnedLabels ?? [])
      setFilter('')
    }
  }, [isOpen, mapState])

  // Fetch lines if not loaded
  useEffect(() => {
    if (!isOpen || !personId || draft.lines.length > 0) return
    fetch(`/api/maps/lines/${personId}`)
      .then(res => res.ok ? res.json() as Promise<{ lines: AcgLine[] }> : null)
      .then(data => {
        if (data) {
          setDraft(prev => ({ ...prev, lines: data.lines }))
          setLinesLoaded(true)
        }
      })
      .catch(() => {})
  }, [isOpen, personId, draft.lines.length])

  // Fetch paran data when modal opens, if not already loaded
  useEffect(() => {
    if (!isOpen || !personId || (draft.paranLines && draft.paranLines.length > 0)) return
    setParanLoading(true)
    fetch(`/api/parans/${personId}`)
      .then(res => res.ok ? res.json() as Promise<{ parans: Array<{ chartPoint1: string; paranType1: string; chartPoint2: string; paranType2: string; latitude: number }> }> : null)
      .then(data => {
        if (data?.parans && Array.isArray(data.parans)) {
          const lines = data.parans.map(toParanLine)
          setDraft(prev => ({ ...prev, paranLines: lines, showParans: prev.showParans ?? false }))
        }
      })
      .catch(() => {})
      .finally(() => setParanLoading(false))
  }, [isOpen, personId, draft.paranLines?.length])

  // Initialize map
  useEffect(() => {
    if (!isOpen || !mapContainerRef.current) return

    const timeout = setTimeout(() => {
      if (!mapContainerRef.current) return

      const map = new maplibregl.Map({
        container: mapContainerRef.current,
        style: maptilerStyleUrl(draft.style.baseStyle),
        center: draft.viewport.center,
        zoom: draft.viewport.zoom,
        bearing: draft.viewport.bearing,
        pitch: draft.viewport.pitch,
        preserveDrawingBuffer: true,
      })

      mapRef.current = map

      map.on('load', () => {
        readdParanLayers(map, draft.paranLines, draft.showParans, draft.style.lineOpacity)
        readdVisibleLayers(map, draft.lines, draft.style.lineOpacity)
      })

      map.on('moveend', () => {
        const c = map.getCenter()
        setDraft(prev => ({
          ...prev,
          viewport: {
            center: [c.lng, c.lat],
            zoom: map.getZoom(),
            bearing: map.getBearing(),
            pitch: map.getPitch(),
          },
        }))
      })
    }, 150)

    return () => {
      clearTimeout(timeout)
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, linesLoaded])

  const filterLower = filter.toLowerCase().trim()

  const filteredLines = useMemo(() => {
    if (!filterLower) return draft.lines
    return draft.lines.filter(l =>
      l.planet.toLowerCase().includes(filterLower) ||
      l.lineType.toLowerCase().includes(filterLower)
    )
  }, [draft.lines, filterLower])

  if (!isOpen) return null

  const allFilteredVisible = filteredLines.length > 0 && filteredLines.every(l => l.visible)
  const visibleCount = draft.lines.filter(l => l.visible).length

  function toggleLine(planet: string, lineType: string) {
    const line = draft.lines.find(l => l.planet === planet && l.lineType === lineType)
    if (!line) return
    const newVisible = !line.visible

    setDraft(prev => ({
      ...prev,
      lines: prev.lines.map(l =>
        l.planet === planet && l.lineType === lineType ? { ...l, visible: newVisible } : l
      ),
    }))

    // Also remove pinned label if hiding the line
    if (!newVisible) {
      setPinnedLabels(prev => prev.filter(p => !(p.planet === planet && p.lineType === lineType)))
    }

    const map = mapRef.current
    if (map) {
      const layerId = `acg-${planet}-${lineType}`
      const hitLayerId = `${layerId}-hit`
      if (newVisible && !map.getLayer(layerId)) {
        addAcgLayer(map, line, draft.style.lineOpacity)
      } else if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, 'visibility', newVisible ? 'visible' : 'none')
        if (map.getLayer(hitLayerId)) {
          map.setLayoutProperty(hitLayerId, 'visibility', newVisible ? 'visible' : 'none')
        }
      }
    }
  }

  function setAllFiltered(visible: boolean) {
    const keys = new Set(filteredLines.map(l => `${l.planet}-${l.lineType}`))
    setDraft(prev => ({
      ...prev,
      lines: prev.lines.map(l =>
        keys.has(`${l.planet}-${l.lineType}`) ? { ...l, visible } : l
      ),
    }))

    // Remove pinned labels for lines being hidden
    if (!visible) {
      setPinnedLabels(prev => prev.filter(p => !keys.has(`${p.planet}-${p.lineType}`)))
    }

    const map = mapRef.current
    if (map) {
      filteredLines.forEach(line => {
        const layerId = `acg-${line.planet}-${line.lineType}`
        const hitLayerId = `${layerId}-hit`
        if (visible && !map.getLayer(layerId)) {
          addAcgLayer(map, line, draft.style.lineOpacity)
        } else if (map.getLayer(layerId)) {
          map.setLayoutProperty(layerId, 'visibility', visible ? 'visible' : 'none')
          if (map.getLayer(hitLayerId)) {
            map.setLayoutProperty(hitLayerId, 'visibility', visible ? 'visible' : 'none')
          }
        }
      })
    }
  }

  function toggleParanVisibility(show: boolean) {
    setDraft(prev => ({ ...prev, showParans: show }))
    const map = mapRef.current
    if (!map) return
    const opacity = draft.style.lineOpacity
    if (show) {
      // Add layers if not present, or show them
      draft.paranLines?.forEach((line, i) => {
        const layerId = `paran-${i}-${line.planet}-${line.planet2}-${line.paranType1}-${line.paranType2}`
        const hitLayerId = `${layerId}-hit`
        if (!map.getLayer(layerId)) {
          addParanLayer(map, line, i, opacity)
        } else {
          map.setLayoutProperty(layerId, 'visibility', 'visible')
          if (map.getLayer(hitLayerId)) map.setLayoutProperty(hitLayerId, 'visibility', 'visible')
        }
      })
    } else {
      // Hide all paran layers
      draft.paranLines?.forEach((line, i) => {
        const layerId = `paran-${i}-${line.planet}-${line.planet2}-${line.paranType1}-${line.paranType2}`
        const hitLayerId = `${layerId}-hit`
        if (map.getLayer(layerId)) {
          map.setLayoutProperty(layerId, 'visibility', 'none')
        }
        if (map.getLayer(hitLayerId)) {
          map.setLayoutProperty(hitLayerId, 'visibility', 'none')
        }
      })
    }
  }

  async function calculateParans() {
    if (!personId) return
    setParanCalculating(true)
    try {
      const res = await fetch(`/api/parans/calculate/${personId}`, { method: 'POST' })
      if (res.ok) {
        // Re-fetch the paran data
        const dataRes = await fetch(`/api/parans/${personId}`)
        if (dataRes.ok) {
          const data = await dataRes.json() as { parans: Array<{ chartPoint1: string; paranType1: string; chartPoint2: string; paranType2: string; latitude: number }> }
          if (data?.parans && Array.isArray(data.parans)) {
            const lines = data.parans.map(toParanLine)
            setDraft(prev => ({ ...prev, paranLines: lines, showParans: true }))
            // Add layers to map immediately
            const map = mapRef.current
            if (map) {
              lines.forEach((line, i) => addParanLayer(map, line, i, draft.style.lineOpacity))
            }
          }
        }
      }
    } catch { /* silent */ }
    finally { setParanCalculating(false) }
  }

  function setBaseStyle(value: string) {
    const currentLines = draft.lines
    const currentOpacity = draft.style.lineOpacity
    const currentParanLines = draft.paranLines
    const currentShowParans = draft.showParans
    setDraft(prev => ({ ...prev, style: { ...prev.style, baseStyle: value } }))
    const map = mapRef.current
    if (map) {
      map.setStyle(maptilerStyleUrl(value))
      // setStyle clears all layers — re-add paran lines then visible ACG lines once the new style loads
      map.once('style.load', () => {
        readdParanLayers(map, currentParanLines, currentShowParans, currentOpacity)
        readdVisibleLayers(map, currentLines, currentOpacity)
      })
    }
  }

  function removePinnedLabel(planet: string, lineType: string) {
    setPinnedLabels(prev => prev.filter(p => !(p.planet === planet && p.lineType === lineType)))
  }

  // Compute pixel positions for pinned labels based on current map view
  const pinnedPixels = pinnedLabels.map(pin => {
    const map = mapRef.current
    if (!map) return null
    const px = map.project([pin.lngLat[0], pin.lngLat[1]])
    return { ...pin, x: px.x, y: px.y }
  }).filter(Boolean) as (PinnedLabel & { x: number; y: number })[]

  async function handleApply() {
    let blob: Blob | null = null
    const map = mapRef.current
    if (map) {
      try {
        const mapCanvas = map.getCanvas()
        const w = mapCanvas.width
        const h = mapCanvas.height

        // Create composite canvas with pinned labels drawn on top
        const composite = document.createElement('canvas')
        composite.width = w
        composite.height = h
        const ctx = composite.getContext('2d')!
        ctx.drawImage(mapCanvas, 0, 0)

        // Draw only user-pinned labels
        if (pinnedLabels.length > 0) {
          const dpr = window.devicePixelRatio || 1
          const fontSize = 11 * dpr
          ctx.font = `bold ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`
          const padX = 5 * dpr
          const padY = 3 * dpr

          for (const pin of pinnedLabels) {
            const px = map.project([pin.lngLat[0], pin.lngLat[1]])
            const x = px.x * dpr
            const y = px.y * dpr

            const textWidth = ctx.measureText(pin.label).width
            const boxW = textWidth + padX * 2
            const boxH = fontSize + padY * 2
            const bx = x + 8 * dpr
            const by = y - boxH / 2

            // Background pill
            ctx.fillStyle = 'rgba(0,0,0,0.85)'
            ctx.fillRect(bx, by, boxW, boxH)

            // Label text — symbol in line color, rest in white
            const symText = pin.label.split(' ')[0]
            const restText = ' ' + pin.label.split(' ').slice(1).join(' ')
            const symWidth = ctx.measureText(symText).width

            ctx.fillStyle = pin.color
            ctx.fillText(symText, bx + padX, by + padY + fontSize * 0.85)
            ctx.fillStyle = '#ffffff'
            ctx.fillText(restText, bx + padX + symWidth, by + padY + fontSize * 0.85)
          }
        }

        blob = await new Promise<Blob | null>(resolve =>
          composite.toBlob(b => resolve(b), 'image/png')
        )
      } catch {
        // fallback to server-side render
      }
    }
    onApply({ ...draft, pinnedLabels }, blob)
    onClose()
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 max-sm:p-0"
      data-testid="map-config-modal"
      onMouseDown={e => e.stopPropagation()}
      onKeyDown={e => e.stopPropagation()}
    >
      <div className="bg-background-primary text-text-primary border-4 border-border-black shadow-[6px_6px_0px_0px_#0A0A0A] w-full max-w-3xl flex flex-col max-sm:max-w-none max-sm:m-0 max-sm:border-0 max-sm:shadow-none max-sm:h-full" style={{ height: 'min(85vh, 640px)' }}>
        {/* Header */}
        <div className="px-6 py-4 border-b-4 border-border-black flex items-center justify-between">
          <div>
            <h2 className="font-['Space_Grotesk'] font-bold uppercase text-lg">Configure Map</h2>
            <p className="text-xs text-text-secondary mt-1">Pan, zoom, and rotate to frame your view. Click a line to pin its label.</p>
          </div>
          <button onClick={onClose} className="text-text-secondary hover:text-text-primary text-xl leading-none px-2">&times;</button>
        </div>

        {/* Body: map + sidebar */}
        <div className="flex flex-1 min-h-0 max-sm:flex-col max-sm:overflow-y-auto">
          {/* Map — takes most of the space */}
          <div className="flex-1 min-w-0 relative max-sm:min-h-[250px] max-sm:flex-shrink-0">
            {/* Location search overlay */}
            <div className="absolute top-2 left-2 z-[60]">
              <input
                type="text"
                value={locationSearch}
                onChange={e => setLocationSearch(e.target.value)}
                onKeyDown={async e => {
                  if (e.key !== 'Enter' || !locationSearch.trim()) return
                  setSearching(true)
                  try {
                    const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(locationSearch)}&format=json&limit=1`, {
                      headers: { 'User-Agent': 'Starchart/1.0' }
                    })
                    const data = await res.json()
                    if (data?.[0]) {
                      const lat = parseFloat(data[0].lat)
                      const lng = parseFloat(data[0].lon)
                      mapRef.current?.flyTo({ center: [lng, lat], zoom: 5, duration: 1500 })
                    }
                  } catch { /* silent */ }
                  finally { setSearching(false) }
                }}
                placeholder={searching ? 'Searching...' : 'Search location...'}
                className="px-3 py-1.5 text-xs border-2 border-border-black bg-background-primary text-text-primary w-48 focus:outline-none focus:border-accent-yellow font-medium"
                style={{ backgroundColor: 'rgba(255,254,249,0.95)' }}
              />
            </div>
            <div
              ref={mapContainerRef}
              className="w-full h-full"
            />
            {/* Hover tooltip */}
            {tooltip && (
              <div
                className="pointer-events-none absolute z-[100] px-2 py-1 text-xs text-white whitespace-nowrap font-bold"
                style={{ left: tooltip.x + 12, top: tooltip.y - 8, backgroundColor: 'rgba(0,0,0,0.85)' }}
              >
                <span style={{ color: tooltip.color }}>{tooltip.label.split(' ')[0]}</span>
                {' '}{tooltip.label.split(' ').slice(1).join(' ')}
              </div>
            )}
            {/* Map style switcher overlay */}
            <div className="absolute bottom-2 right-2 z-[60] flex gap-0.5">
              {BASE_STYLES.map(style => (
                <button
                  key={style.value}
                  onClick={() => setBaseStyle(style.value)}
                  className={`text-[10px] px-1.5 py-0.5 border border-border-black font-bold transition-colors ${
                    draft.style.baseStyle === style.value
                      ? 'bg-accent-yellow'
                      : 'bg-background-primary/90 hover:bg-background-secondary'
                  }`}
                >
                  {style.label}
                </button>
              ))}
            </div>
            {/* Pinned labels — rendered as DOM elements over the map */}
            {pinnedPixels.map(pin => (
              <div
                key={`${pin.planet}-${pin.lineType}`}
                className="absolute z-[90] px-2 py-1 text-xs text-white whitespace-nowrap font-bold cursor-pointer group/pin"
                style={{ left: pin.x + 12, top: pin.y - 8, backgroundColor: 'rgba(0,0,0,0.85)' }}
                onClick={() => removePinnedLabel(pin.planet, pin.lineType)}
                title="Click to remove label"
              >
                <span style={{ color: pin.color }}>{pin.label.split(' ')[0]}</span>
                {' '}{pin.label.split(' ').slice(1).join(' ')}
                <span className="ml-1 opacity-0 group-hover/pin:opacity-100 transition-opacity text-text-secondary">&times;</span>
              </div>
            ))}
          </div>

          {/* Sidebar controls */}
          <div className="w-64 flex-shrink-0 border-l-4 border-border-black flex flex-col overflow-hidden max-sm:w-full max-sm:border-l-0 max-sm:border-t-4 max-sm:flex-shrink-0">
            {/* Planet lines */}
            <div className="p-4 flex-1 flex flex-col gap-2 min-h-0">
              <h3 className="font-['Space_Grotesk'] font-bold uppercase text-xs tracking-wider text-text-secondary shrink-0">
                Planetary Lines ({visibleCount})
              </h3>

              {/* Filter + toggle */}
              <div className="flex items-center gap-1 shrink-0">
                <input
                  type="text"
                  value={filter}
                  onChange={e => setFilter(e.target.value)}
                  placeholder="Filter..."
                  className="flex-1 border-2 border-border-black px-2 py-1 text-xs bg-background-primary placeholder:text-text-secondary focus:outline-none"
                />
                <button
                  onClick={() => setAllFiltered(!allFilteredVisible)}
                  className="shrink-0 border-2 border-border-black bg-background-secondary text-xs font-bold px-2 py-1 hover:bg-accent-yellow transition-colors whitespace-nowrap"
                >
                  {allFilteredVisible ? 'None' : 'All'}
                </button>
              </div>

              {/* Quick filter chips */}
              <div className="flex flex-wrap gap-1 shrink-0">
                {ANGULARITIES.map(ang => (
                  <button
                    key={ang}
                    onClick={() => setFilter(f => f === ang ? '' : ang)}
                    className={`text-xs px-2 py-0.5 border-2 border-border-black font-bold transition-colors ${
                      filter === ang
                        ? 'bg-accent-yellow'
                        : 'bg-background-primary hover:bg-background-secondary'
                    }`}
                  >
                    {ang}
                  </button>
                ))}
              </div>

              {/* Line list — scrollable */}
              <ul className="flex-1 space-y-0.5 overflow-y-auto min-h-0 max-sm:max-h-48 max-sm:flex-none">
                {draft.lines.length === 0 ? (
                  <li className="text-xs text-text-secondary py-2">Loading lines...</li>
                ) : filteredLines.length === 0 ? (
                  <li className="text-xs text-text-secondary py-2">No match</li>
                ) : (
                  filteredLines.map(line => {
                    const isPinned = pinnedLabels.some(p => p.planet === line.planet && p.lineType === line.lineType)
                    return (
                      <li
                        key={`${line.planet}-${line.lineType}`}
                        className="flex items-center gap-2 py-1 px-1 hover:bg-background-secondary cursor-pointer"
                        onClick={() => toggleLine(line.planet, line.lineType)}
                      >
                        <input
                          type="checkbox"
                          checked={line.visible}
                          readOnly
                          className="accent-border-black pointer-events-none"
                        />
                        <span className="w-3 h-3 shrink-0 border border-border-black" style={{ backgroundColor: line.color }} />
                        <span className="text-xs capitalize text-text-primary font-medium truncate">
                          {line.planet} {line.lineType}
                        </span>
                        {isPinned && (
                          <span className="ml-auto text-[10px] text-accent-yellow shrink-0" title="Label pinned">
                            &#x1F4CC;
                          </span>
                        )}
                      </li>
                    )
                  })
                )}
              </ul>
            </div>

            {/* Paran Lines */}
            <div className="p-4 border-t-2 border-border-black">
              <h3 className="font-['Space_Grotesk'] font-bold uppercase text-xs tracking-wider text-text-secondary mb-2">
                Paran Lines {draft.paranLines && draft.paranLines.length > 0 ? `(${draft.paranLines.length})` : ''}
              </h3>
              {paranLoading ? (
                <p className="text-xs text-text-secondary">Loading parans...</p>
              ) : draft.paranLines && draft.paranLines.length > 0 ? (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showParans ?? false}
                    onChange={e => toggleParanVisibility(e.target.checked)}
                    className="accent-border-black"
                  />
                  <span className="text-xs font-medium text-text-primary">Show paran lines</span>
                </label>
              ) : (
                <div>
                  <p className="text-xs text-text-secondary mb-2">No parans calculated yet.</p>
                  <button
                    onClick={calculateParans}
                    disabled={paranCalculating || !personId}
                    className="text-xs px-3 py-1.5 border-2 border-border-black bg-background-primary font-bold hover:bg-accent-yellow transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {paranCalculating ? 'Calculating...' : 'Calculate Parans'}
                  </button>
                </div>
              )}
            </div>

          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t-4 border-border-black flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm border-2 border-border-black bg-background-primary text-text-primary font-bold hover:bg-background-secondary transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleApply}
            className="px-4 py-2 text-sm bg-accent-yellow text-text-primary border-2 border-border-black shadow-[2px_2px_0px_0px_#0A0A0A] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[1px_1px_0px_0px_#0A0A0A] transition-all font-bold"
          >
            Capture & Insert
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
