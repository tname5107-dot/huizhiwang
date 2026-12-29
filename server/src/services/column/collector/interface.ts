// Column V2 — ISourceCollector: unified interface for all question source platforms
// Each platform implements this interface to collect student questions

export interface SourceItem {
  source: 'rss' | 'arxiv' | 'semantic_scholar' | 'qq_channel' | 'baidu_zhidao' | 'weibo' | 'xiaohongshu' | 'bilibili' | 'zhihu'
  rawId: string           // platform-specific unique ID (URL path or API identifier)
  title: string
  content: string
  url?: string
  authorName?: string
  likeCount?: number
  commentCount?: number
  collectedAt: Date
  metadata?: Record<string, unknown>
}

export interface ISourceCollector {
  /** Unique platform identifier */
  readonly platform: SourceItem['source']

  /** Human-readable collector name */
  readonly name: string

  /**
   * Collect items since a given date.
   * Returns all new items if `since` is omitted (full collection).
   */
  collect(since?: Date): Promise<SourceItem[]>
}

export interface CollectorStats {
  platform: SourceItem['source']
  total: number
  inserted: number   // new items
  skipped: number    // duplicates (by rawId)
  errors: number
  durationMs: number
}
