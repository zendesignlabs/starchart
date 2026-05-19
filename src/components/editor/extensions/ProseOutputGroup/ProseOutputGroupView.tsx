'use client'

import { NodeViewContent, NodeViewWrapper } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'
import { X } from 'lucide-react'

export function ProseOutputGroupView({ node, deleteNode }: NodeViewProps) {
  const title = (node.attrs.title as string) || 'Output block'

  return (
    <NodeViewWrapper
      className="prose-output-group group/prose-output relative my-6"
      data-prose-output-kind={node.attrs.kind || 'generic'}
    >
      <button
        type="button"
        onClick={deleteNode}
        className="absolute right-0 top-0 z-10 min-h-8 min-w-8 rounded-sm bg-background-primary/90 p-1 text-text-secondary opacity-0 shadow-sm transition-opacity hover:bg-background-secondary hover:text-[#CC0000] group-hover/prose-output:opacity-100"
        title={`Delete ${title}`}
        aria-label={`Delete ${title}`}
        contentEditable={false}
      >
        <X className="mx-auto h-4 w-4" />
      </button>
      <NodeViewContent className="prose-output-content pr-10" />
    </NodeViewWrapper>
  )
}
