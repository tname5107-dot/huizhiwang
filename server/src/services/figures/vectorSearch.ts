// Figure vector search — queries figure_chunks table using pgvector cosine distance
import { pool } from '../../db/pool.js'
import type { FigureSearchResult } from '../../types/figures.js'

/**
 * Search figure_chunks for content semantically similar to the query embedding.
 * Scoped to a specific figureId. Returns topK results with source title.
 */
export async function searchFigureChunks(
  figureId: string,
  embedding: number[],
  topK: number = 5
): Promise<FigureSearchResult[]> {
  const vectorStr = `[${embedding.join(',')}]`
  const { rows } = await pool.query(
    `SELECT
      fc.content,
      1 - (fc.embedding <=> $1::vector) AS similarity,
      fc.source_id,
      COALESCE(fs.title, '未知来源') AS source_title,
      fc.metadata
     FROM figure_chunks fc
     LEFT JOIN figure_sources fs ON fc.source_id = fs.id
     WHERE fc.figure_id = $2
     ORDER BY fc.embedding <=> $1::vector
     LIMIT $3`,
    [vectorStr, figureId, topK]
  )

  return rows.map(r => ({
    content: r.content,
    similarity: parseFloat(r.similarity),
    source_id: r.source_id,
    source_title: r.source_title,
    metadata: r.metadata || {},
  }))
}

/**
 * Delete all chunks for a figure (before reindexing).
 */
export async function deleteFigureChunks(figureId: string): Promise<void> {
  await pool.query('DELETE FROM figure_chunks WHERE figure_id = $1', [figureId])
}

/**
 * Get chunk count for a figure.
 */
export async function getFigureChunkCount(figureId: string): Promise<number> {
  const { rows } = await pool.query(
    'SELECT COUNT(*)::int AS count FROM figure_chunks WHERE figure_id = $1',
    [figureId]
  )
  return rows[0].count
}
