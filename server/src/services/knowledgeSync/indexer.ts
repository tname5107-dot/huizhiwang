// Knowledge indexer — indexes published content into knowledge_chunks for RAG
import { pool } from '../../db/pool.js'
import { chunkDocument, chunkDocumentWithStructure } from '../ai/chunker.js'
import { getVectorStore } from '../ai/vectorStore/factory.js'
import { getLLMProvider } from '../ai/llmProvider/factory.js'
import type { Document } from '../ai/vectorStore/interface.js'

/** Index a single published content item into the vector store */
export async function indexContent(contentId: string): Promise<void> {
  const store = getVectorStore()
  const llm = getLLMProvider()

  // Fetch published content
  const { rows: [content] } = await pool.query(
    `SELECT c.id, c.content_type AS "contentType", c.title, c.body, c.extra, c.published_at AS "publishedAt"
     FROM contents c WHERE c.id = $1 AND c.status = 'published'`,
    [contentId]
  )
  if (!content) return

  // Remove existing chunks for this content (re-index scenario)
  await store.deleteByContentId(contentId)

  // Build text from body + extracted file text
  const extractedText = (content.extra?.extractedText as string) || ''
  const text = (content.body || '') + (extractedText ? '\n\n' + extractedText : '')
  if (!text.trim()) return

  // Chunk the document with structure annotation
  const { chunks: annotatedChunks, chapterCount } = chunkDocumentWithStructure(text)
  if (annotatedChunks.length === 0) return

  // Build metadata (attached to every chunk), now with heading info
  const baseMetadata: Record<string, unknown> = {
    module: content.contentType,
    contentId: content.id,
    title: content.title,
    publishedAt: content.publishedAt,
  }

  // Batch embed all chunks
  const texts = annotatedChunks.map(c => c.content)
  const embeddings = await llm.embedBatch(texts)

  // Build document objects with per-chunk heading metadata
  const documents: Document[] = annotatedChunks.map((c, i) => ({
    contentId: content.id,
    chunkIndex: c.index,
    content: c.content,
    embedding: embeddings[i],
    metadata: {
      ...baseMetadata,
      headingPath: c.headingPath,
      headingLevel: c.headingLevel,
    },
  }))

  // Upsert into vector store
  await store.upsert(documents)
}

/** Index all currently published content (used for initial seeding or admin reindex) */
export async function indexAllPublished(): Promise<void> {
  const { rows } = await pool.query(
    `SELECT id FROM contents WHERE status = 'published' ORDER BY created_at DESC`
  )

  let succeeded = 0
  let failed = 0
  for (const row of rows) {
    try {
      await indexContent(row.id)
      succeeded++
    } catch (err) {
      failed++
      console.error(`Failed to index content ${row.id}:`, err)
    }
  }
  console.log(`Reindex complete: ${succeeded} succeeded, ${failed} failed out of ${rows.length} total`)
}

/** Get indexing statistics */
export async function getIndexStats(): Promise<{ totalContents: number; totalChunks: number }> {
  const store = getVectorStore()
  const [{ rows: [contentCount] }, chunkCount] = await Promise.all([
    pool.query("SELECT COUNT(*)::int FROM contents WHERE status = 'published'"),
    store.count(),
  ])
  return {
    totalContents: contentCount.count,
    totalChunks: chunkCount,
  }
}
