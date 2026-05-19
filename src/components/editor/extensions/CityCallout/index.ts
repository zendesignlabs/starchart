import { Node } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import type React from 'react'
import { CityCalloutView } from './CityCalloutView'

export const CityCallout = Node.create({
  name: 'cityCallout',
  group: 'block',
  atom: false,
  draggable: true,
  content: 'inline*',

  addAttributes() {
    return {
      cities:    { default: [] },
      lineLabel: { default: '' },
      lineType:  { default: '' },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-city-callout]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', { 'data-city-callout': '', ...HTMLAttributes }]
  },

  addNodeView() {
    return ReactNodeViewRenderer(CityCalloutView as React.ComponentType<any>)
  },
})
