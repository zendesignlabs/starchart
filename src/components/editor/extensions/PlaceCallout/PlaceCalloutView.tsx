'use client'

import { NodeViewWrapper, NodeViewContent } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'
import { MapPin, X } from 'lucide-react'

export function PlaceCalloutView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const placeName = (node.attrs.placeName as string) || ''
  const lines = (node.attrs.lines as string) || ''

  return (
    <NodeViewWrapper>
      <div className="my-3 group/callout relative">
        <div className="flex items-center gap-1.5" contentEditable={false}>
          <MapPin className="h-4 w-4 text-text-secondary shrink-0" />
          <input
            type="text"
            value={placeName}
            onChange={e => updateAttributes({ placeName: e.target.value })}
            placeholder="City, Country"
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
            value={lines}
            onChange={e => updateAttributes({ lines: e.target.value })}
            placeholder="Nearby ACG lines..."
            className="pl-6 mt-1 text-text-secondary outline-none bg-transparent border-none p-0 w-full"
          />
        </div>
        <NodeViewContent className="pl-6 mt-2" />
      </div>
    </NodeViewWrapper>
  )
}
