import { describe, it, expect } from 'vitest'
import { chunkDocument } from '../chunker.js'

describe('chunkDocument', () => {
  it('returns empty array for empty text', () => {
    expect(chunkDocument('')).toEqual([])
  })

  it('returns empty array for whitespace-only text', () => {
    expect(chunkDocument('   \n\n  ')).toEqual([])
  })

  it('handles a single short paragraph', () => {
    const text = '这是一段简短的中文文本。'
    const chunks = chunkDocument(text)
    expect(chunks.length).toBe(1)
    expect(chunks[0].content).toBe(text)
    expect(chunks[0].index).toBe(0)
    expect(chunks[0].tokenCount).toBeGreaterThan(0)
  })

  it('splits on paragraph boundaries (double newline)', () => {
    const text = '段落一。\n\n段落二。\n\n段落三。'
    const chunks = chunkDocument(text)
    expect(chunks.length).toBeGreaterThanOrEqual(1)
    const combined = chunks.map(c => c.content).join('')
    expect(combined).toContain('段落一')
    expect(combined).toContain('段落三')
  })

  it('preserves content integrity across chunks', () => {
    const text = '第一段内容包含重要信息。\n\n第二段内容也很关键。'
    const chunks = chunkDocument(text)
    const combined = chunks.map(c => c.content).join('')
    expect(combined).toContain('重要信息')
    expect(combined).toContain('很关键')
  })

  it('handles English text', () => {
    const text = 'This is a paragraph with English content.\n\nAnother paragraph here.'
    const chunks = chunkDocument(text)
    expect(chunks.length).toBeGreaterThanOrEqual(1)
  })

  it('handles mixed Chinese and English', () => {
    const text = '中文段落 with English words mixed in.\n\nAnother 段落 with 混合内容.'
    const chunks = chunkDocument(text)
    expect(chunks.length).toBeGreaterThanOrEqual(1)
  })

  it('assigns incrementing chunk indices', () => {
    const text = '段落A\n\n段落B\n\n段落C\n\n段落D\n\n段落E'
    const chunks = chunkDocument(text)
    for (let i = 0; i < chunks.length; i++) {
      expect(chunks[i].index).toBe(i)
    }
  })
})
