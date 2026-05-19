import { Node } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import type React from 'react'
import { ChartBlockView } from './ChartBlockView'

export const ChartBlock = Node.create({
  name: 'chartBlock',
  group: 'block',
  atom: true,       // non-splittable; caption stored as attr, not NodeViewContent
  draggable: true,

  addAttributes() {
    return {
      personId:       { default: null },
      chartContextId: { default: null },
      chartDataAt:    { default: null },
      chartBirthUTC:  { default: null },
      chartLat:       { default: null },
      chartLng:       { default: null },
      chartLabel:     { default: '' },
      caption:        { default: '' },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-chart-block]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', { 'data-chart-block': '', ...HTMLAttributes }]
  },

  addNodeView() {
    return ReactNodeViewRenderer(ChartBlockView as React.ComponentType<any>, {
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement
        if (target?.isContentEditable) return true
        const tag = target?.tagName?.toLowerCase()
        if (tag === 'button') return true
        return false
      },
    })
  },
})
