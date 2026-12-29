// Figure types — shared between routes, services, and crawlers

export interface Figure {
  id: string
  name: string
  name_en?: string
  era?: string
  fields: string[]
  avatar?: string
  bio?: string
  quotes: string[]
  system_prompt?: string
  search_keywords: string[]
  status: 'draft' | 'published' | 'hidden'
  created_at: string
  updated_at: string
}

export interface FigureSource {
  id: string
  figure_id: string
  source_type: 'wikipedia' | 'book' | 'article' | 'manual'
  title?: string
  url?: string
  raw_text?: string
  weight: number
  chunk_count: number
  processed_at?: string
  created_at: string
}

export interface FigureChunk {
  id: string
  figure_id: string
  source_id?: string
  chunk_index: number
  content: string
  metadata: Record<string, unknown>
  created_at: string
}

export interface FigureSearchResult {
  content: string
  similarity: number
  source_id: string
  source_title: string
  metadata: Record<string, unknown>
}

export interface CreateFigureInput {
  name: string
  name_en?: string
  era?: string
  fields?: string[]
  avatar?: string
  bio?: string
  quotes?: string[]
  system_prompt?: string
  search_keywords?: string[]
}

export interface UpdateFigureInput {
  name?: string
  name_en?: string
  era?: string
  fields?: string[]
  avatar?: string
  bio?: string
  quotes?: string[]
  system_prompt?: string
  search_keywords?: string[]
  status?: 'draft' | 'published' | 'hidden'
}

export interface AddSourceInput {
  source_type: 'wikipedia' | 'book' | 'article' | 'manual'
  title?: string
  url?: string
  raw_text?: string
  weight?: number
}
