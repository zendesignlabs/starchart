import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import type React from 'react'
import { PlaceCalloutView } from './PlaceCalloutView'

export const PlaceCallout = Node.create({
  name: 'placeCallout',
  group: 'block',
  content: 'block+',
  draggable: true,

  addAttributes() {
    return {
      placeName: { default: '' },
      lines: { default: '' },
      collapsed: { default: false },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-place-callout]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-place-callout': '' }, HTMLAttributes), 0]
  },

  addNodeView() {
    return ReactNodeViewRenderer(PlaceCalloutView as React.ComponentType<any>, {
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement
        const tag = target?.tagName?.toLowerCase()
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return true
        if (target?.closest?.('button')) return true
        return false
      },
    })
  },
})
