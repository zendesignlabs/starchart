'use client'

import { useEffect, useRef, useState } from 'react'

const PLANET_SYMBOLS: Record<string, string> = {
  sun: '☉', moon: '☽', mercury: '☿', venus: '♀', mars: '♂',
  jupiter: '♃', saturn: '♄', uranus: '♅', neptune: '♆', pluto: '⯓',
  chiron: '⚷', nnode: '☊',
}

function buildLabel(line: { planet: string; lineType: string }) {
  const sym = PLANET_SYMBOLS[line.planet.toLowerCase()] || ''
  const name = line.planet.charAt(0).toUpperCase() + line.planet.slice(1)
  return `${sym} ${name} ${line.lineType}`
}

interface LineTooltip { x: number; y: number; label: string; color: string }

interface MapModalState {
  open: boolean
  mapState: Record<string, any> | null
}

export default function MapExploreHandler() {
  const [modal, setModal] = useState<MapModalState>({ open: false, mapState: null })
  const [tooltip, setTooltip] = useState<LineTooltip | null>(null)
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<any>(null)

  useEffect(() => {
    const buttons = document.querySelectorAll<HTMLButtonElement>('.explore-btn')

    function handleClick(btn: HTMLButtonElement) {
      return () => {
        const raw = btn.getAttribute('data-mapstate')
        if (!raw) return
        try {
          const mapState = JSON.parse(raw)
          setModal({ open: true, mapState })
        } catch {
          // ignore parse errors
        }
      }
    }

    const handlers: Array<{ btn: HTMLButtonElement; handler: () => void }> = []
    buttons.forEach((btn) => {
      const handler = handleClick(btn)
      btn.addEventListener('click', handler)
      handlers.push({ btn, handler })
    })

    // Auto-open the first map if ?map=1 is in the URL
    if (new URLSearchParams(window.location.search).get('map') === '1' && buttons.length > 0) {
      const raw = buttons[0].getAttribute('data-mapstate')
      if (raw) {
        try {
          setModal({ open: true, mapState: JSON.parse(raw) })
        } catch { /* ignore */ }
      }
    }

    return () => {
      handlers.forEach(({ btn, handler }) => btn.removeEventListener('click', handler))
    }
  }, [])

  useEffect(() => {
    if (!modal.open || !modal.mapState || !mapContainerRef.current) return

    let mounted = true

    async function initMap() {
      const maplibregl = await import('maplibre-gl')
      await import('maplibre-gl/dist/maplibre-gl.css' as any)

      if (!mounted || !mapContainerRef.current) return

      const { viewport, style, lines = [] } = modal.mapState!
      const rawStyle: string = style?.baseStyle ?? 'dataviz-dark'
      const styleUrl = rawStyle.startsWith('mapbox://')
        ? `https://api.maptiler.com/maps/dataviz-dark/style.json?key=${process.env.NEXT_PUBLIC_MAPTILER_KEY}`
        : `https://api.maptiler.com/maps/${rawStyle}/style.json?key=${process.env.NEXT_PUBLIC_MAPTILER_KEY}`

      const map = new (maplibregl as any).default.Map({
        container: mapContainerRef.current,
        style: styleUrl,
        center: viewport?.center ?? [0, 30],
        zoom: viewport?.zoom ?? 2,
        bearing: viewport?.bearing ?? 0,
        pitch: viewport?.pitch ?? 0,
      })

      mapInstanceRef.current = map

      map.on('load', () => {
        if (!mounted) return
        const visibleLines = (lines as any[]).filter((l: any) => l.visible)
        visibleLines.forEach((line: any) => {
          const sourceId = `acg-${line.planet}-${line.lineType}`
          map.addSource(sourceId, {
            type: 'geojson',
            data: {
              type: 'Feature',
              geometry: { type: 'LineString', coordinates: line.coordinates },
              properties: {},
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
              'line-opacity': style?.lineOpacity ?? 1,
            },
          })

          const label = buildLabel(line)
          map.on('mousemove', sourceId, (e: any) => {
            map.getCanvas().style.cursor = 'pointer'
            setTooltip({ x: e.point.x, y: e.point.y, label, color: line.color })
          })
          map.on('mouseleave', sourceId, () => {
            map.getCanvas().style.cursor = ''
            setTooltip(null)
          })
        })
      })
    }

    initMap().catch(console.error)

    return () => {
      mounted = false
      setTooltip(null)
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
      }
    }
  }, [modal.open, modal.mapState])

  if (!modal.open) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-4xl h-[600px] rounded-lg overflow-hidden">
        <button
          onClick={() => setModal({ open: false, mapState: null })}
          className="absolute top-3 right-3 z-10 bg-white/90 text-black rounded-full w-8 h-8 flex items-center justify-center text-lg font-bold hover:bg-white"
          aria-label="Close map"
        >
          ×
        </button>
        <div ref={mapContainerRef} className="w-full h-full" />
        {tooltip && (
          <div
            className="pointer-events-none absolute z-[100] px-2 py-1 text-xs text-white whitespace-nowrap font-bold"
            style={{ left: tooltip.x + 12, top: tooltip.y - 8, backgroundColor: 'rgba(0,0,0,0.85)' }}
          >
            <span style={{ color: tooltip.color }}>{tooltip.label.split(' ')[0]}</span>
            {' '}{tooltip.label.split(' ').slice(1).join(' ')}
          </div>
        )}
      </div>
    </div>
  )
}
