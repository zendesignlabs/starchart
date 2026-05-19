'use client'

import { useState } from 'react'
import { NodeViewWrapper, NodeViewContent } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'
import { RefreshCw } from 'lucide-react'
import type { CityResult } from '@/lib/city-clustering'

interface AcgLine {
  planet: string
  lineType: string
  coordinates: [number, number][]
}

export function CityCalloutView({ node, updateAttributes, editor }: NodeViewProps) {
  const cities = (node.attrs.cities ?? []) as CityResult[]
  const lineLabel = node.attrs.lineLabel as string
  const lineType = node.attrs.lineType as string

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const personId = ((editor.storage as unknown as Record<string, any>).cityCallout?.personId as string | undefined)

  const [isPickerOpen, setIsPickerOpen] = useState(false)
  const [isLoadingLines, setIsLoadingLines] = useState(false)
  const [isLoadingCities, setIsLoadingCities] = useState(false)
  const [lines, setLines] = useState<AcgLine[]>([])
  const [selectedLineIndex, setSelectedLineIndex] = useState(0)
  const [loadError, setLoadError] = useState<string | null>(null)

  async function openPicker() {
    setIsPickerOpen(true)
    setIsLoadingLines(true)
    setLoadError(null)
    try {
      const res = await fetch(`/api/maps/lines/${personId}`)
      if (!res.ok) throw new Error('fetch failed')
      const data = await res.json()
      setLines(data.lines)
      setSelectedLineIndex(0)
    } catch {
      setLoadError('Failed to load lines — try again')
    } finally {
      setIsLoadingLines(false)
    }
  }

  async function loadCities() {
    setIsLoadingCities(true)
    setLoadError(null)
    const selectedLine = lines[selectedLineIndex]
    try {
      const res = await fetch('/api/cities/near-line', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queryType: 'acg-line',
          coordinates: selectedLine.coordinates,
        }),
      })
      if (!res.ok) throw new Error('fetch failed')
      const data = await res.json()
      const allCities = data.clusters.flatMap((c: { label: string; cities: CityResult[] }) => c.cities)
      updateAttributes({
        cities: allCities,
        lineLabel: selectedLine.planet,
        lineType: selectedLine.lineType,
      })
      setIsPickerOpen(false)
    } catch {
      setLoadError('Failed to load cities — try again')
    } finally {
      setIsLoadingCities(false)
    }
  }

  return (
    <NodeViewWrapper>
      <div className="border-b-4 border-border-black bg-background-secondary my-3 px-4 py-3">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="text-text-secondary font-bold min-w-0 break-words">
            Cities near {lineLabel || '—'} {lineType || ''}
          </div>
          {cities.length > 0 && personId && (
            <button
              onClick={openPicker}
              className="min-h-8 min-w-8 text-text-secondary hover:text-text-primary hover:bg-background-primary p-1 shrink-0"
              title="Refresh cities"
            >
              <RefreshCw className="h-4 w-4 mx-auto" />
            </button>
          )}
        </div>

        {/* City list */}
        <div className="text-text-primary font-medium">
          {cities.length === 0 ? (
            <div className="flex items-center gap-2">
              <span className="text-text-secondary italic">No cities loaded</span>
              {personId && (
                <button
                  onClick={openPicker}
                  className="text-xs text-text-primary underline hover:no-underline font-bold"
                >
                  Refresh cities
                </button>
              )}
            </div>
          ) : (
            cities.map((city, i) => (
              <span key={city.id}>
                <span className={city.isSpiritualSite ? 'font-bold text-text-primary' : 'text-text-primary'}>
                  {city.isSpiritualSite ? (
                    <><span className="text-accent-yellow font-bold mr-0.5">✦</span>{city.name}</>
                  ) : city.name}
                </span>
                {i < cities.length - 1 ? <span className="text-text-secondary">, </span> : ''}
              </span>
            ))
          )}
        </div>

        {/* Line picker overlay */}
        {isPickerOpen && (
          <div className="mt-3 p-3 bg-background-primary border-4 border-border-black">
            {isLoadingLines ? (
              <span className="text-xs text-text-secondary">Loading lines...</span>
            ) : loadError ? (
              <span className="text-xs text-[#FF0000] font-bold">{loadError}</span>
            ) : (
              <>
                <select
                  value={selectedLineIndex}
                  onChange={e => setSelectedLineIndex(Number(e.target.value))}
                  className="w-full border-4 border-border-black px-2 py-1 mb-2 bg-background-primary font-medium"
                >
                  {lines.map((line, i) => (
                    <option key={i} value={i}>{line.planet} {line.lineType}</option>
                  ))}
                </select>
                <div className="flex gap-2 items-center">
                  <button
                    onClick={loadCities}
                    disabled={isLoadingCities}
                    className="px-3 py-1 text-xs bg-accent-yellow text-text-primary border-2 border-border-black font-bold disabled:opacity-50"
                  >
                    {isLoadingCities ? 'Loading...' : 'Load'}
                  </button>
                  <button
                    onClick={() => setIsPickerOpen(false)}
                    className="text-xs text-text-secondary hover:text-text-primary font-medium"
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        <NodeViewContent className="mt-2 text-text-primary font-medium" />
      </div>
    </NodeViewWrapper>
  )
}
