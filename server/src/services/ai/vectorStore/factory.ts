// VectorStore factory — returns the configured vector store implementation
import { VECTOR_STORE_TYPE } from '../../../config.js'
import type { IVectorStore } from './interface.js'
import { pgvectorStore } from './pgvector.js'

let cached: IVectorStore | null = null

export function getVectorStore(): IVectorStore {
  if (cached) return cached

  switch (VECTOR_STORE_TYPE) {
    case 'pgvector':
      cached = pgvectorStore
      return cached
    // Future: case 'qdrant': cached = qdrantStore; return cached
    // Future: case 'pinecone': cached = pineconeStore; return cached
    default:
      throw new Error(`Unknown vector store type: ${VECTOR_STORE_TYPE}`)
  }
}
