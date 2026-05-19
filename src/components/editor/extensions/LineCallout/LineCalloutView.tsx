'use client'

import { NodeViewWrapper, NodeViewContent } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'
import { X } from 'lucide-react'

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

export function LineCalloutView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const planet = (node.attrs.planet as string) || ''
  const lineType = (node.attrs.lineType as string) || ''
  const cities = (node.attrs.cities as string) || ''

  const planetKey = planet.toLowerCase()
  const symbol = PLANET_SYMBOLS[planetKey] || ''
  const color = PLANET_COLORS[planetKey] || '#888'

  return (
    <NodeViewWrapper>
      <div className="my-3 group/callout relative">
        <div className="flex items-center gap-1.5" contentEditable={false}>
          <span style={{ color }} className="text-4xl leading-none shrink-0 min-w-10 text-center">
            {symbol}
          </span>
          <input
            type="text"
            value={`${planet.charAt(0).toUpperCase() + planet.slice(1)} ${lineType} Line`}
            onChange={e => {
              const text = e.target.value.trim()
              const parts = text.replace(/ line$/i, '').split(/\s+/)
              if (parts.length >= 2) {
                updateAttributes({ planet: parts[0].toLowerCase(), lineType: parts[1].toUpperCase() })
              } else if (parts.length === 1) {
                updateAttributes({ planet: parts[0].toLowerCase() })
              }
            }}
            className="font-bold text-text-primary outline-none bg-transparent border-none p-0 flex-1 min-w-0"
          />
          <button
            type="button"
            onClick={deleteNode}
            className="min-h-8 min-w-8 p-1 opacity-0 group-hover/callout:opacity-100 bg-transparent border-none cursor-pointer text-text-secondary hover:text-[#CC0000] transition-opacity shrink-0"
            title="Delete callout"
          >
            <X className="h-4 w-4 mx-auto" />
          </button>
        </div>

        <div contentEditable={false}>
          <input
            type="text"
            value={cities}
            onChange={e => updateAttributes({ cities: e.target.value })}
            placeholder="Cities along this line..."
            className="pl-6 mt-1 text-text-secondary outline-none bg-transparent border-none p-0 w-full"
          />
        </div>
        <NodeViewContent className="pl-6 mt-2" />
      </div>
    </NodeViewWrapper>
  )
}
