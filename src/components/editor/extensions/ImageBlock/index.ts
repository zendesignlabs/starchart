import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import type React from 'react'
import { ImageBlockView } from './ImageBlockView'

export const ImageBlock = Node.create({
  name: 'imageBlock',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src:     { default: null },
      alt:     { default: '' },
      caption: { default: '' },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-image-block]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-image-block': '' })]
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageBlockView as React.ComponentType<any>, {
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
