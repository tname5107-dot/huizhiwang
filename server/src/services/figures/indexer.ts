// Figure indexer — chunks text sources and indexes them into figure_chunks
// Reuses the existing chunkDocument from the AI chunker + LLM embedding
import { pool } from '../../db/pool.js'
import { chunkDocument } from '../ai/chunker.js'
import { getLLMProvider } from '../ai/llmProvider/factory.js'
import { deleteFigureChunks, getFigureChunkCount } from './vectorSearch.js'

/**
 * Index a single figure source — chunk its text, embed each chunk, insert into figure_chunks.
 * This is intentionally fire-and-forget (called from route handlers without awaiting).
 */
export async function indexFigureSource(figureId: string, sourceId: string): Promise<void> {
  try {
    // 1. Fetch source text
    const { rows: [source] } = await pool.query(
      'SELECT raw_text FROM figure_sources WHERE id = $1 AND figure_id = $2',
      [sourceId, figureId]
    )
    if (!source?.raw_text) {
      console.warn(`[figureIndexer] Source ${sourceId} has no raw_text, skipping`)
      return
    }

    // 2. Delete existing chunks for this source
    await pool.query('DELETE FROM figure_chunks WHERE source_id = $1', [sourceId])

    // 3. Chunk the text
    const chunks = chunkDocument(source.raw_text)
    if (chunks.length === 0) {
      console.warn(`[figureIndexer] Source ${sourceId} produced 0 chunks`)
      return
    }

    // 4. Embed all chunks
    const llm = getLLMProvider()
    const texts = chunks.map(c => c.content)
    const embeddings = await llm.embedBatch(texts)

    // 5. Insert chunks with embeddings
    for (let i = 0; i < chunks.length; i++) {
      const vectorStr = `[${embeddings[i].join(',')}]`
      await pool.query(
        `INSERT INTO figure_chunks (figure_id, source_id, chunk_index, content, embedding, metadata)
         VALUES ($1, $2, $3, $4, $5::vector, $6)`,
        [figureId, sourceId, i, chunks[i].content, vectorStr, JSON.stringify({})]
      )
    }

    // 6. Update source metadata
    await pool.query(
      'UPDATE figure_sources SET chunk_count = $1, processed_at = NOW() WHERE id = $2',
      [chunks.length, sourceId]
    )

    console.log(`[figureIndexer] Indexed ${chunks.length} chunks for source ${sourceId}`)
  } catch (err) {
    console.error(`[figureIndexer] Failed to index source ${sourceId}:`, err)
  }
}

/**
 * Reindex all sources for a figure — delete all existing chunks, then re-index each source.
 */
export async function reindexFigure(figureId: string): Promise<{ chunkCount: number }> {
  // 1. Delete all existing chunks
  await deleteFigureChunks(figureId)

  // 2. Reset source chunk counts
  await pool.query(
    'UPDATE figure_sources SET chunk_count = 0, processed_at = NULL WHERE figure_id = $1',
    [figureId]
  )

  // 3. Fetch all sources with raw_text
  const { rows: sources } = await pool.query(
    "SELECT id FROM figure_sources WHERE figure_id = $1 AND raw_text IS NOT NULL AND raw_text != ''",
    [figureId]
  )

  // 4. Index each source sequentially
  for (const source of sources) {
    await indexFigureSource(figureId, source.id)
  }

  const count = await getFigureChunkCount(figureId)
  console.log(`[figureIndexer] Reindex complete for figure ${figureId}: ${count} total chunks`)
  return { chunkCount: count }
}
