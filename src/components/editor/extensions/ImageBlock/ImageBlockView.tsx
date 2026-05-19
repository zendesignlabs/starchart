'use client'
import { NodeViewWrapper } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'

export function ImageBlockView({ node, updateAttributes }: NodeViewProps) {
  const { src, alt, caption } = node.attrs as { src: string; alt: string; caption: string }

  return (
    <NodeViewWrapper className="image-block my-6">
      <div contentEditable={false} className="flex flex-col items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          className="w-full rounded-lg object-contain max-h-[600px]"
        />
        <p
          contentEditable
          suppressContentEditableWarning
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation() } }}
          onBlur={e => updateAttributes({ caption: e.currentTarget.textContent ?? '' })}
          className="text-center text-sm text-text-secondary font-medium mt-2 outline-none min-w-[200px]"
          data-placeholder="Add a caption..."
        >
          {caption}
        </p>
      </div>
    </NodeViewWrapper>
  )
}
