import RssParser from 'rss-parser'
import { BaseCrawler, type CrawlerItem } from './base.js'

interface RssFeedConfig {
  url: string
  name: string
  category: string
}

const FEEDS: RssFeedConfig[] = [
  // Chinese education news sources
  { url: 'https://www.jiemodui.com/rss', name: '芥末堆', category: 'industry' },
  // International education sources
  { url: 'https://www.chronicle.com/feed', name: 'Chronicle of Higher Education', category: 'academic' },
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

export class RssNewsCrawler extends BaseCrawler {
  name = 'RSS News'
  source = 'RSS'
  private parser = new RssParser({ timeout: 15000 })

  async *crawl(): AsyncGenerator<CrawlerItem> {
    for (const feed of FEEDS) {
      console.log(`[RSS] Fetching: ${feed.name} (${feed.url})`)
      let items: RssItem[] = []

      try {
        const result = await this.parser.parseURL(feed.url)
        items = (result.items || []) as RssItem[]
      } catch (err) {
        console.error(`[RSS] Failed to parse ${feed.name}:`, (err as Error).message)
        continue
      }

      for (const item of items) {
        if (!item.title) continue
        yield {
          title: item.title,
          summary: (item.contentSnippet || item.content || '').slice(0, 500),
          content: item.content || item.contentSnippet || '',
          category: feed.category,
          tags: (item.categories || []).slice(0, 5),
          source: feed.name,
          sourceUrl: item.link || undefined,
        }
      }

      await new Promise(r => setTimeout(r, 2000))
    }
  }

  protected contentType() { return 'news' }
  protected authorId() { return '55479cc4-53e5-4eec-9096-9ff5059732c9' }
}
