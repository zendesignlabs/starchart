import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import { TextSelection } from '@tiptap/pm/state'
import type React from 'react'
import { LineCalloutView } from './LineCalloutView'

export const LineCallout = Node.create({
  name: 'lineCallout',
  group: 'block',
  content: 'block+',
  draggable: true,

  addAttributes() {
    return {
      planet: { default: '' },
      lineType: { default: '' },
      cities: { default: '' },
      collapsed: { default: false },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-line-callout]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-line-callout': '' }, HTMLAttributes), 0]
  },

  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => {
        const { state, dispatch } = editor.view
        const { selection, schema } = state
        const { $from } = selection

        let calloutDepth: number | null = null
        for (let depth = $from.depth; depth > 0; depth -= 1) {
          if ($from.node(depth).type.name === this.name) {
            calloutDepth = depth
            break
          }
        }

        if (calloutDepth === null) return false
        if (!$from.parent.isTextblock || $from.parent.content.size > 0) return false

        const paragraph = schema.nodes.paragraph
        if (!paragraph) return false

        const calloutNode = $from.node(calloutDepth)
        const calloutEnd = $from.after(calloutDepth)
        const currentBlockStart = $from.before($from.depth)
        const currentBlockEnd = $from.after($from.depth)
        const isOnlyChild = calloutNode.childCount === 1

        const tr = state.tr
        let insertPos = calloutEnd

        // Default ProseMirror behavior lifts an empty child out of this block+ node,
        // which can replace an otherwise-empty callout with a plain paragraph.
        // Preserve the callout and use Enter on an empty line as an exit gesture.
        if (!isOnlyChild) {
          tr.delete(currentBlockStart, currentBlockEnd)
          insertPos -= currentBlockEnd - currentBlockStart
        }

        tr.insert(insertPos, paragraph.create())
        tr.setSelection(TextSelection.near(tr.doc.resolve(insertPos + 1)))
        dispatch(tr.scrollIntoView())
        return true
      },
    }
  },

  addNodeView() {
    return ReactNodeViewRenderer(LineCalloutView as React.ComponentType<any>, {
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
