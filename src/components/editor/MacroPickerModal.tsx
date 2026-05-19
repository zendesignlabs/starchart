'use client'

import { useState, useEffect, useCallback } from 'react'
import type { Editor } from '@tiptap/core'
import type { Macro } from '@/types/macro'

interface Props {
  isOpen: boolean
  onClose: () => void
  editor: Editor
}

export function MacroPickerModal({ isOpen, onClose, editor }: Props) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Macro[]>([])
  const [loading, setLoading] = useState(false)

  const search = useCallback(async (q: string) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/macros?search=${encodeURIComponent(q)}`)
      if (res.ok) {
        const data = await res.json()
        setResults(data)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isOpen) return
    const timer = setTimeout(() => search(query), 250)
    return () => clearTimeout(timer)
  }, [query, isOpen, search])

  useEffect(() => {
    if (isOpen) {
      setQuery('')
      setResults([])
      search('')
    }
  }, [isOpen, search])

  const handleSelect = useCallback(async (macro: Macro) => {
    const res = await fetch(`/api/macros/${macro.id}`)
    if (!res.ok) return
    const full: Macro = await res.json()

    // Deep-copy the content nodes from the macro doc
    const contentDoc = JSON.parse(JSON.stringify(full.contentJson)) as { type: string; content?: unknown[] }

    // Expand any macroBlock nodes (stale DB data) into their prose content
    const expandNodes = (nodes: unknown[]): unknown[] =>
      nodes.flatMap((node) => {
        const n = node as { type: string; attrs?: Record<string, unknown>; content?: unknown[] }
        if (n.type === 'macroBlock') {
          const snapshot = n.attrs?.contentSnapshot as { content?: unknown[] } | null
          if (snapshot?.content && snapshot.content.length > 0) return expandNodes(snapshot.content)
          return [{ type: 'paragraph', content: [{ type: 'text', text: n.attrs?.title ?? '' }] }]
        }
        return [node]
      })

    const children = expandNodes(contentDoc?.content ?? [])

    if (children.length > 0) {
      editor.chain().focus().insertContent(children).run()
    } else {
      // Fallback: insert a paragraph with the title if content is empty
      editor.chain().focus().insertContent({
        type: 'paragraph',
        content: [{ type: 'text', text: full.title }],
      }).run()
    }

    onClose()
  }, [editor, onClose])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="bg-background-primary border-4 border-border-black shadow-[6px_6px_0px_0px_#0A0A0A] w-full max-w-md p-4" onClick={e => e.stopPropagation()}>
        <input
          autoFocus
          type="text"
          placeholder="Search Library..."
          value={query}
          onChange={e => setQuery(e.target.value)}
          className="w-full border-4 border-border-black px-3 py-2 text-sm mb-3 outline-none bg-background-primary font-medium"
        />
        {loading && <div className="text-xs text-text-secondary mb-2">Searching...</div>}
        {!loading && results.length === 0 && query && (
          <div className="text-sm text-text-secondary py-4 text-center">Nothing in your Library matches &ldquo;{query}&rdquo;</div>
        )}
        <ul className="max-h-64 overflow-y-auto">
          {results.map(macro => (
            <li
              key={macro.id}
              className="flex items-center gap-3 px-3 py-2.5 cursor-pointer border-b-2 border-border-black last:border-b-0 hover:bg-accent-yellow transition-colors"
              onClick={() => handleSelect(macro)}
            >
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold text-text-primary truncate">{macro.title}</div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="border-2 border-border-black bg-background-secondary text-text-secondary text-xs font-bold px-2 py-0.5">{macro.category}</span>
                  <span className="text-xs text-text-secondary font-medium">{macro.triggerKey}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
