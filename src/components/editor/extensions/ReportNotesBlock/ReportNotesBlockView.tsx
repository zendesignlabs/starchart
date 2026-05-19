'use client'

import { useEffect, useState } from 'react'
import { NodeViewWrapper } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'
import { Save, X } from 'lucide-react'

export function ReportNotesBlockView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const [value, setValue] = useState((node.attrs.text as string) || '')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    setValue((node.attrs.text as string) || '')
  }, [node.attrs.text])

  const save = () => {
    updateAttributes({ text: value })
    window.dispatchEvent(new CustomEvent('tiptap:save-report-notes', { detail: { text: value } }))
    setSaved(true)
    window.setTimeout(() => setSaved(false), 1800)
  }

  return (
    <NodeViewWrapper
      className="report-notes-block group/report-notes relative my-6 rounded-lg border-2 border-dashed border-border-black bg-accent-yellow/15 p-4"
      data-report-notes-block=""
    >
      <button
        type="button"
        onClick={deleteNode}
        className="absolute right-2 top-2 z-10 min-h-8 min-w-8 rounded-sm bg-background-primary/90 p-1 text-text-secondary opacity-0 shadow-sm transition-opacity hover:bg-background-secondary hover:text-[#CC0000] group-hover/report-notes:opacity-100"
        title="Remove note block"
        aria-label="Remove note block"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="mb-2 pr-10">
        <p className="text-xs font-bold uppercase tracking-wide text-text-secondary">Private report notes</p>
        <p className="text-xs text-text-secondary">Practitioner-only. Saving updates the report notes; deleting this block only removes it from the editor.</p>
      </div>
      <textarea
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Context for your eyes only while writing this report…"
        rows={5}
        className="w-full resize-y rounded-md border-2 border-border-black bg-background-primary px-3 py-2 text-sm text-text-primary outline-none focus:bg-white"
      />
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          className="inline-flex items-center gap-2 border-2 border-border-black bg-background-primary px-3 py-1.5 text-xs font-bold shadow-[2px_2px_0px_0px_#0A0A0A] transition-all hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none"
        >
          <Save className="h-3.5 w-3.5" />
          Save note
        </button>
        {saved && <span className="text-xs font-semibold text-text-secondary">Saved to report notes</span>}
      </div>
    </NodeViewWrapper>
  )
}
