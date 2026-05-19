import { Node } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import dynamic from 'next/dynamic'

// dynamic() at module scope — safer than inside addNodeView()
const MapBlockView = dynamic(
  () => import('./MapBlockView').then(m => ({ default: m.MapBlockView })),
  { ssr: false }
)

export const MapBlock = Node.create({
  name: 'mapBlock',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      mapState:       { default: null },
      caption:        { default: '' },
      variant:        { default: 'regional' },
      personId:       { default: null },
      chartContextId: { default: null },
      chartLabel:     { default: '' },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-map-block]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', { 'data-map-block': '', ...HTMLAttributes }]
  },

  addNodeView() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return ReactNodeViewRenderer(MapBlockView as React.ComponentType<any>, {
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
