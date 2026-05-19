'use client'

import { NodeViewWrapper } from '@tiptap/react'
import { generateHTML } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import type { MacroImage } from '@/types/macro'

interface MacroBlockAttrs {
  macroId: string | null
  title: string
  layout: 'SINGLE' | 'TWO_COLUMN'
  insertedAt: string | null
  contentSnapshot: Record<string, unknown> | null
  imagesSnapshot: MacroImage[]
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function MacroBlockView({ node, selected }: any) {
  const { title, layout, contentSnapshot, imagesSnapshot } = node.attrs

  const contentHtml = contentSnapshot
    ? generateHTML(contentSnapshot as Parameters<typeof generateHTML>[0], [StarterKit])
    : ''

  const images: MacroImage[] = Array.isArray(imagesSnapshot) ? imagesSnapshot : []
  const firstImage = images[0]

  return (
    <NodeViewWrapper
      className={`macro-block border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A] my-6 ${selected ? 'ring-2 ring-accent-yellow' : ''}`}
      data-macro-block=""
    >
      {/* Drag handle / title badge */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 px-3 py-1.5 bg-accent-yellow border-b-4 border-border-black">
        <span className="text-xs font-bold text-text-primary">Interpretation:</span>
        <span className="text-xs font-bold text-text-primary break-words min-w-0">{title}</span>
      </div>

      {/* Content area */}
      <div className="p-4 bg-background-primary">
        {layout === 'TWO_COLUMN' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            {/* Left column: first image */}
            <div>
              {firstImage ? (
                <figure>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={firstImage.url}
                    alt={firstImage.alt}
                    className="w-full h-auto border-2 border-border-black"
                  />
                  {firstImage.caption && (
                    <figcaption className="text-xs text-text-secondary font-medium mt-1">
                      {firstImage.caption}
                    </figcaption>
                  )}
                </figure>
              ) : (
                <div className="text-xs text-text-secondary italic">No image</div>
              )}
            </div>
            {/* Right column: content */}
            <div>
              <span className="text-xs text-text-secondary font-bold uppercase tracking-wider mb-2 block">{title}</span>
              <div
                className="prose prose-sm max-w-none pointer-events-none"
                dangerouslySetInnerHTML={{ __html: contentHtml }}
              />
            </div>
          </div>
        ) : (
          /* SINGLE layout */
          <div>
            <span className="text-xs text-text-secondary font-bold uppercase tracking-wider mb-2 block">{title}</span>
            <div
              className="prose prose-sm max-w-none pointer-events-none"
              dangerouslySetInnerHTML={{ __html: contentHtml }}
            />
            {images.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {images.map((img, i) => (
                  <figure key={i}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.url}
                      alt={img.alt}
                      className="h-24 w-auto border-2 border-border-black"
                    />
                    {img.caption && (
                      <figcaption className="text-xs text-text-secondary font-medium mt-1">
                        {img.caption}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </NodeViewWrapper>
  )
}
