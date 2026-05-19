import { Extension } from '@tiptap/core'

export const MoveBlock = Extension.create({
  name: 'moveBlock',

  addKeyboardShortcuts() {
    return {
      'Alt-ArrowUp': ({ editor }) => {
        const { state, dispatch } = editor.view
        const { $from } = state.selection

        // Find the top-level block containing the cursor
        const depth = $from.depth
        let blockStart = $from.start(1)
        let blockEnd = $from.end(1)

        if (depth < 1) return false

        // Resolve the block node at depth 1 (top-level)
        const blockPos = $from.before(1)
        const block = state.doc.nodeAt(blockPos)
        if (!block) return false

        // Can't move up if already first block
        if (blockPos === 0) return false

        // Get the previous block
        const $blockPos = state.doc.resolve(blockPos)
        const prevBlockPos = $blockPos.before(1) !== undefined ? blockPos - 1 : null
        if (prevBlockPos === null || prevBlockPos < 0) return false

        // Find the start of the previous sibling
        const prevResolved = state.doc.resolve(blockPos - 1)
        const prevStart = prevResolved.start(1)
        const prevNode = state.doc.nodeAt(prevResolved.before(1))
        if (!prevNode) return false

        const prevBlockStart = prevResolved.before(1)

        // Swap: delete current block, insert before previous
        const tr = state.tr
        const blockSlice = state.doc.slice(blockPos, blockPos + block.nodeSize)

        tr.delete(blockPos, blockPos + block.nodeSize)
        tr.insert(prevBlockStart, blockSlice.content)

        // Restore cursor position in the moved block
        const newPos = prevBlockStart + 1
        tr.setSelection((state.selection.constructor as any).near(tr.doc.resolve(newPos)))

        dispatch(tr.scrollIntoView())
        return true
      },

      'Alt-ArrowDown': ({ editor }) => {
        const { state, dispatch } = editor.view
        const { $from } = state.selection

        if ($from.depth < 1) return false

        const blockPos = $from.before(1)
        const block = state.doc.nodeAt(blockPos)
        if (!block) return false

        const blockEnd = blockPos + block.nodeSize

        // Can't move down if already last block
        if (blockEnd >= state.doc.content.size) return false

        // Get the next block
        const nextNode = state.doc.nodeAt(blockEnd)
        if (!nextNode) return false

        const nextBlockEnd = blockEnd + nextNode.nodeSize

        // Swap: delete next block, insert before current
        const tr = state.tr
        const nextSlice = state.doc.slice(blockEnd, nextBlockEnd)

        tr.delete(blockEnd, nextBlockEnd)
        tr.insert(blockPos, nextSlice.content)

        // Restore cursor in the moved block (now shifted down by next block's size)
        const newPos = blockPos + nextNode.nodeSize + 1
        tr.setSelection((state.selection.constructor as any).near(tr.doc.resolve(newPos)))

        dispatch(tr.scrollIntoView())
        return true
      },
    }
  },
})
