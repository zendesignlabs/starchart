import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import type React from 'react'
import { ProseOutputGroupView } from './ProseOutputGroupView'

export const ProseOutputGroup = Node.create({
  name: 'proseOutputGroup',
  group: 'block',
  content: 'block+',
  draggable: true,

  addAttributes() {
    return {
      kind: { default: 'generic' },
      title: { default: 'Output block' },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-prose-output-group]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-prose-output-group': '' }, HTMLAttributes), 0]
  },

  addNodeView() {
    return ReactNodeViewRenderer(ProseOutputGroupView as React.ComponentType<any>, {
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement
        if (target?.closest?.('button')) return true
        return false
      },
    })
  },
})
