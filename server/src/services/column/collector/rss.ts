// RSS collector — collects student questions from education RSS feeds
// Saves to source_items table (not directly to contents — goes through distillation first)
import RssParser from 'rss-parser'
import { pool } from '../../../db/pool.js'
import { createHash } from 'crypto'
import type { ISourceCollector, SourceItem, CollectorStats } from './interface.js'

interface RssFeedConfig {
  url: string
  name: string
  category: string
}

const FEEDS: RssFeedConfig[] = [
  // Chinese education Q&A sources
  { url: 'https://www.jiemodui.com/rss', name: '芥末堆', category: 'education_industry' },
  // International
  { url: 'https://www.chronicle.com/feed', name: 'Chronicle of Higher Education', category: 'academic' },
  // Stack Exchange hot questions (Math, Physics, CS)
  { url: 'https://stackexchange.com/feeds/tagsets/389372/math-and-science-hot-questions', name: 'StackExchange STEM', category: 'stem_qna' },
]

type RssItem = {
  title?: string
  contentSnippet?: string
  content?: string
  link?: string
  pubDate?: string
  creator?: string
  categories?: string[]
}

export class RssCollector implements ISourceCollector {
  readonly platform = 'rss' as const
  readonly name = 'RSS 教育资讯采集器'
  private parser = new RssParser({ timeout: 15000 })

  async collect(): Promise<SourceItem[]> {
    const results: SourceItem[] = []

    for (const feed of FEEDS) {
      console.log(`[RSS Collector] Fetching: ${feed.name}`)
      try {
        const result = await this.parser.parseURL(feed.url)
        const items = (result.items || []) as RssItem[]

        for (const item of items) {
          if (!item.title) continue
          const content = item.content || item.contentSnippet || ''
          const rawId = item.link || createHash('md5').update(item.title + content.slice(0, 200)).digest('hex')

          results.push({
            source: 'rss',
            rawId,
            title: item.title,
            content: content.slice(0, 5000),
            url: item.link,
            authorName: item.creator,
            collectedAt: new Date(),
            metadata: {
              feed: feed.name,
              category: feed.category,
              pubDate: item.pubDate,
              tags: (item.categories || []).slice(0, 5),
            },
          })
        }
      } catch (err) {
        console.error(`[RSS Collector] Failed to parse ${feed.name}:`, (err as Error).message)
      }

      // Rate limiting between feeds
      await new Promise(r => setTimeout(r, 2000))
    }

    return results
  }

  /** Save collected items to source_items, return stats */
  async saveItems(items: SourceItem[]): Promise<CollectorStats> {
    const stats: CollectorStats = { platform: 'rss', total: items.length, inserted: 0, skipped: 0, errors: 0, durationMs: 0 }
    const start = Date.now()

    for (const item of items) {
      try {
        const contentHash = createHash('md5').update(item.content).digest('hex')
        await pool.query(
          `INSERT INTO source_items (source, raw_id, title, content, url, author_name, like_count, comment_count, collected_at, metadata, content_hash)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
           ON CONFLICT (source, raw_id) DO NOTHING`,
          [
            item.source,
            item.rawId,
            item.title.slice(0, 2000),
            item.content.slice(0, 5000),
            item.url || null,
            item.authorName || null,
            item.likeCount || 0,
            item.commentCount || 0,
            item.collectedAt.toISOString(),
            JSON.stringify(item.metadata || {}),
            contentHash,
          ]
        )
        stats.inserted++
      } catch (err) {
        stats.errors++
        console.error(`[RSS Collector] Error saving "${item.title.slice(0, 50)}":`, (err as Error).message)
      }
    }

    stats.durationMs = Date.now() - start
    console.log(`[RSS Collector] Done: ${stats.inserted} inserted, ${stats.skipped} skipped, ${stats.errors} errors in ${stats.durationMs}ms`)
    return stats
  }
}
