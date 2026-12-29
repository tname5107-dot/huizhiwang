// pgvector implementation of IVectorStore
// Uses PostgreSQL pgvector extension with HNSW index for ANN search
import { pool } from '../../../db/pool.js'
import type { IVectorStore, SearchFilter, SearchResult, Document } from './interface.js'

/** Format a number array as pgvector literal: [0.1, 0.2, ...] */
function formatVector(embedding: number[]): string {
  return `[${embedding.join(',')}]`
}

export const pgvectorStore: IVectorStore = {
  async search(embedding: number[], topK: number, filter?: SearchFilter): Promise<SearchResult[]> {
    const vec = formatVector(embedding)
    const params: unknown[] = [vec, topK]

    let filterSQL = ''
    if (filter?.module) {
      params.push(filter.module)
      filterSQL = `AND metadata->>'module' = $${params.length}`
    }
    if (filter?.contentIds?.length) {
      params.push(filter.contentIds)
      filterSQL += ` AND metadata->>'contentId' = ANY($${params.length}::text[])`
    }

    const { rows } = await pool.query(
      `SELECT
         id,
         content_id AS "contentId",
         chunk_index AS "chunkIndex",
         content,
         1 - (embedding <=> $1::vector) AS similarity,
         metadata
       FROM knowledge_chunks
       WHERE embedding IS NOT NULL ${filterSQL}
       ORDER BY embedding <=> $1::vector
       LIMIT $2`,
      params
    )
    return rows as SearchResult[]
  },

  async upsert(documents: Document[]): Promise<void> {
    if (documents.length === 0) return

    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      for (const doc of documents) {
        if (doc.id) {
          // Update existing chunk
          await client.query(
            `UPDATE knowledge_chunks
             SET content = $1, embedding = $2::vector, metadata = $3
             WHERE id = $4`,
            [doc.content, doc.embedding ? formatVector(doc.embedding) : null, JSON.stringify(doc.metadata), doc.id]
          )
        } else {
          // Insert new chunk
          await client.query(
            `INSERT INTO knowledge_chunks (content_id, chunk_index, content, embedding, metadata)
             VALUES ($1, $2, $3, $4::vector, $5)`,
            [
              doc.contentId,
              doc.chunkIndex,
              doc.content,
              doc.embedding ? formatVector(doc.embedding) : null,
              JSON.stringify(doc.metadata),
            ]
          )
        }
      }
      await client.query('COMMIT')
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
  },

  async deleteByContentId(contentId: string): Promise<void> {
    await pool.query('DELETE FROM knowledge_chunks WHERE content_id = $1', [contentId])
  },

  async count(module?: string): Promise<number> {
    const { rows } = module
      ? await pool.query("SELECT COUNT(*)::int FROM knowledge_chunks WHERE metadata->>'module' = $1", [module])
      : await pool.query('SELECT COUNT(*)::int FROM knowledge_chunks')
    return rows[0].count
  },
}
