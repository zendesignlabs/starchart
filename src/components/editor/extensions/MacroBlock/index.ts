import { Node } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import type React from 'react'
import { MacroBlockView } from './MacroBlockView'

export const MacroBlock = Node.create({
  name: 'macroBlock',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      macroId:         { default: null },
      title:           { default: '' },
      layout:          { default: 'SINGLE' },   // 'SINGLE' | 'TWO_COLUMN'
      insertedAt:      { default: null },
      contentSnapshot: { default: null },
      imagesSnapshot:  { default: [] },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-macro-block]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', { 'data-macro-block': '', ...HTMLAttributes }]
  },

  addNodeView() {
    return ReactNodeViewRenderer(MacroBlockView as React.ComponentType<any>)
  },
})
