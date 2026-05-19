import { describe, it, expect } from 'vitest'
import { stripMacroBlockNodes } from '@/components/editor/SaveToLibraryModal'

describe('stripMacroBlockNodes', () => {
  it('returns doc unchanged when no macroBlock nodes present', () => {
    const doc = {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] }]
    }
    expect(stripMacroBlockNodes(doc)).toEqual(doc)
  })

  it('replaces macroBlock with contentSnapshot.content children', () => {
    const paragraph = { type: 'paragraph', content: [{ type: 'text', text: 'Inner text' }] }
    const doc = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Before' }] },
        {
          type: 'macroBlock',
          attrs: { contentSnapshot: { type: 'doc', content: [paragraph] } },
          content: []
        },
        { type: 'paragraph', content: [{ type: 'text', text: 'After' }] }
      ]
    }
    const result = stripMacroBlockNodes(doc)
    expect(result.content).toHaveLength(3)
    expect(result.content![0]).toEqual({ type: 'paragraph', content: [{ type: 'text', text: 'Before' }] })
    expect(result.content![1]).toEqual(paragraph)
    expect(result.content![2]).toEqual({ type: 'paragraph', content: [{ type: 'text', text: 'After' }] })
  })

  it('removes macroBlock entirely if contentSnapshot is null', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'macroBlock', attrs: { contentSnapshot: null }, content: [] }
      ]
    }
    const result = stripMacroBlockNodes(doc)
    expect(result.content).toHaveLength(0)
  })
})
