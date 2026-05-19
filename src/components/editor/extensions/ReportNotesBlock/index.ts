import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import { ReportNotesBlockView } from './ReportNotesBlockView'

export const ReportNotesBlock = Node.create({
  name: 'reportNotesBlock',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      text: { default: '' },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-report-notes-block]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-report-notes-block': '' })]
  },

  addNodeView() {
    return ReactNodeViewRenderer(ReportNotesBlockView)
  },
})
