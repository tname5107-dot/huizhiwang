// VectorStore interface — abstracts vector database operations for RAG
// v1: pgvector | v2 (future): Qdrant, Pinecone, etc.

export interface SearchFilter {
  module?: 'knowledge' | 'community' | 'collaboration' | 'news'
  contentIds?: string[]
}

export interface SearchResult {
  id: string
  contentId: string
  chunkIndex: number
  content: string
  similarity: number
  metadata: Record<string, unknown>
}

export interface Document {
  id?: string
  contentId: string
  chunkIndex: number
  content: string
  embedding?: number[]
  metadata: Record<string, unknown>
}

export interface IVectorStore {
  /** Search by embedding vector, returns top-K similar chunks */
  search(embedding: number[], topK: number, filter?: SearchFilter): Promise<SearchResult[]>

  /** Insert or update documents (batch with transaction) */
  upsert(documents: Document[]): Promise<void>

  /** Remove all chunks for a given content item */
  deleteByContentId(contentId: string): Promise<void>

  /** Count total chunks, optionally filtered by module */
  count(module?: string): Promise<number>
}
