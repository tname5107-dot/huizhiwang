// Document chunker — splits text into overlapping chunks for embedding
// Strategy: paragraph-based splitting (\\n\\n), with sentence-boundary fallback for oversized paragraphs

import { parseStructure, getHeadingPath } from './structureParser.js'

export interface Chunk {
  content: string
  index: number
  tokenCount: number
}

const MAX_TOKENS = 512
const OVERLAP_TOKENS = 50

/**
 * Estimate token count for mixed Chinese/English text.
 * Chinese characters ~1 token each, English ~1 token per 4 characters.
 * This is a heuristic — not exact but sufficient for chunk sizing.
 */
function estimateTokens(text: string): number {
  let count = 0
  for (const ch of text) {
    // CJK Unified Ideographs range + common punctuation
    count += /[一-鿿㐀-䶿]/.test(ch) ? 1 : 0.25
  }
  return Math.ceil(count)
}

/** Split text on double newlines (paragraph boundaries) */
function splitParagraphs(text: string): string[] {
  return text.split(/\n\n+/).filter(p => p.trim().length > 0)
}

/** Split an oversized paragraph at sentence boundaries */
function splitLongParagraph(text: string): string[] {
  // Split at Chinese sentence endings (。！？；) or newlines
  const sentences = text.split(/(?<=[。！？；\n])/)
  const results: string[] = []
  let current = ''

  for (const s of sentences) {
    if (estimateTokens(current + s) > MAX_TOKENS && current) {
      results.push(current)
      current = s
    } else {
      current += s
    }
  }
  if (current) results.push(current)
  return results
}

/**
 * Chunk a document into pieces suitable for embedding.
 * Returns chunks of max ~512 tokens, preserving paragraph boundaries where possible.
 */
export function chunkDocument(text: string): Chunk[] {
  if (!text?.trim()) return []

  const paragraphs = splitParagraphs(text)
  const chunks: Chunk[] = []
  let currentChunk = ''
  let chunkIndex = 0

  for (const para of paragraphs) {
    const combined = currentChunk ? currentChunk + '\n\n' + para : para
    const tokenEstimate = estimateTokens(combined)

    if (tokenEstimate <= MAX_TOKENS) {
      currentChunk = combined
    } else {
      // Flush current chunk
      if (currentChunk) {
        chunks.push({
          content: currentChunk,
          index: chunkIndex++,
          tokenCount: estimateTokens(currentChunk),
        })
      }

      // If a single paragraph exceeds max, split at sentence boundaries
      if (estimateTokens(para) > MAX_TOKENS) {
        const subChunks = splitLongParagraph(para)
        for (const sc of subChunks) {
          chunks.push({
            content: sc,
            index: chunkIndex++,
            tokenCount: estimateTokens(sc),
          })
        }
        currentChunk = ''
      } else {
        currentChunk = para
      }
    }
  }

  // Don't forget the last chunk
  if (currentChunk.trim()) {
    chunks.push({
      content: currentChunk,
      index: chunkIndex++,
      tokenCount: estimateTokens(currentChunk),
    })
  }

  return chunks
}

// ========== Enhanced chunking with heading path annotations ==========
// Uses structureParser to compute which chapter headings contain each chunk.

export interface AnnotatedChunk extends Chunk {
  headingPath: string[]
  headingLevel: number
}

export interface ChunkStructureResult {
  chunks: AnnotatedChunk[]
  chapterCount: number
}

/**
 * Chunk a document with heading path annotations.
 * Each chunk records which chapter/section headings contain it.
 * The headingPath is embedded in the chunk metadata for vector search.
 */
export function chunkDocumentWithStructure(text: string): ChunkStructureResult {
  const baseChunks = chunkDocument(text)
  if (baseChunks.length === 0) return { chunks: [], chapterCount: 0 }

  const chapters = parseStructure(text)
  const chapterCount = chapters.filter(c => c.level === 2).length

  const annotated: AnnotatedChunk[] = baseChunks.map(c => {
    // Find the position of this chunk's content in the original text
    const offset = text.indexOf(c.content)
    const headingPath = offset >= 0 ? getHeadingPath(chapters, offset) : []
    const headingLevel = headingPath.length || 0

    return {
      ...c,
      headingPath,
      headingLevel,
    }
  })

  return { chunks: annotated, chapterCount }
}
