'use client'
import { NodeViewWrapper } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'
import { useEffect, useState, useCallback } from 'react'
import { RefreshCw } from 'lucide-react'
import { usePlanetHoverTooltip } from '../macros/usePlanetHoverTooltip'

export function ChartBlockView({ node, updateAttributes }: NodeViewProps) {
  const { ref: hoverRef, tooltip } = usePlanetHoverTooltip<HTMLDivElement>()
  const [svgContent, setSvgContent] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [calculating, setCalculating] = useState(false)

  const personId = node.attrs.personId as string | null
  const chartDataAt = node.attrs.chartDataAt as string | null
  const chartBirthUTC = node.attrs.chartBirthUTC as string | null
  const chartLat = node.attrs.chartLat as number | null
  const chartLng = node.attrs.chartLng as number | null

  const fetchSvg = useCallback(() => {
    setSvgContent(null)
    setLoading(true)
    setError(false)

    if (chartBirthUTC && chartLat !== null && chartLng !== null) {
      // Explicit coordinates take precedence (relocated charts, ad-hoc charts)
      fetch('/api/charts/svg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ birthUTC: chartBirthUTC, lat: chartLat, lng: chartLng }),
      })
        .then(res => {
          if (!res.ok) throw new Error('Chart not available')
          return res.text()
        })
        .then(svg => { setSvgContent(svg); setLoading(false) })
        .catch(() => { setLoading(false); setError(true) })
    } else if (personId) {
      const version = chartDataAt ? `?v=${encodeURIComponent(chartDataAt)}` : ''
      fetch(`/api/people/${personId}/chart-svg${version}`)
        .then(res => {
          if (!res.ok) throw new Error('Chart not available')
          return res.text()
        })
        .then(svg => { setSvgContent(svg); setLoading(false) })
        .catch(() => { setLoading(false); setError(true) })
    } else {
      setLoading(false)
      setError(true)
    }
  }, [personId, chartDataAt, chartBirthUTC, chartLat, chartLng])

  useEffect(() => { fetchSvg() }, [fetchSvg])

  const handleCalculate = async () => {
    if (!personId) return
    setCalculating(true)
    try {
      const res = await fetch(`/api/people/${personId}/calculate-chart`, { method: 'POST' })
      if (res.ok) {
        const data = await res.json().catch(() => null)
        if (data?.updatedAt) updateAttributes({ chartDataAt: data.updatedAt })
        // Re-fetch the SVG now that chart data exists
        fetchSvg()
      } else {
        setError(true)
      }
    } catch {
      setError(true)
    } finally {
      setCalculating(false)
    }
  }

  return (
    <NodeViewWrapper className="chart-block my-6" data-drag-handle>
      <div contentEditable={false} className="flex flex-col items-center gap-2">
        {loading && (
          <div className="w-full max-w-[600px] aspect-square bg-background-secondary border-4 border-border-black animate-pulse" />
        )}
        {!loading && error && (
          <div className="w-full max-w-[600px] aspect-square bg-background-secondary border-4 border-border-black flex flex-col items-center justify-center gap-4">
            <p className="text-text-secondary text-sm font-medium">
              {calculating ? 'Calculating chart...' : 'Chart not yet calculated'}
            </p>
            {personId && (
              <button
                onClick={handleCalculate}
                disabled={calculating}
                className="flex items-center gap-2 px-4 py-2 bg-accent-yellow text-text-primary border-2 border-border-black font-bold text-sm shadow-[2px_2px_0px_0px_#0A0A0A] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[1px_1px_0px_0px_#0A0A0A] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RefreshCw className={`w-4 h-4 ${calculating ? 'animate-spin' : ''}`} />
                {calculating ? 'Calculating...' : 'Calculate Chart'}
              </button>
            )}
          </div>
        )}
        {!loading && !error && svgContent && (
          <div ref={hoverRef} className="relative group w-full max-w-[600px]">
            <div className="chart-svg-container" dangerouslySetInnerHTML={{ __html: svgContent }} />
            {tooltip}
            {personId && (
              <div className="absolute top-2 right-2 z-10 flex gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                <button
                  onClick={handleCalculate}
                  disabled={calculating}
                  className="flex min-h-9 items-center gap-2 bg-black/70 px-3 py-2 text-xs text-white hover:bg-black/90 transition-colors border border-white/20 disabled:opacity-50"
                  title="Recalculate chart from ephemeris"
                >
                  <RefreshCw className={`w-4 h-4 ${calculating ? 'animate-spin' : ''}`} />
                  {calculating ? 'Recalculating...' : 'Recalculate'}
                </button>
              </div>
            )}
          </div>
        )}
        {node.attrs.chartLabel && (
          <p className="text-center text-sm font-bold text-text-primary mt-2">
            {node.attrs.chartLabel}
          </p>
        )}
        <p
          contentEditable
          suppressContentEditableWarning
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation() } }}
          onBlur={e => updateAttributes({ caption: e.currentTarget.textContent ?? '' })}
          className="text-center text-sm text-text-secondary font-medium mt-2 outline-none min-w-[200px]"
          data-placeholder="Add a caption..."
        >
          {node.attrs.caption}
        </p>
      </div>
    </NodeViewWrapper>
  )
}
