import 'dotenv/config'
import { ArxivCrawler } from './arxiv.js'
import { SemanticScholarCrawler } from './semantic-scholar.js'
import { RssNewsCrawler } from './rss-news.js'
import { refreshCache } from '../services/autoReview.js'
import { startScheduler, stopScheduler } from './scheduler.js'

async function main() {
  await refreshCache()
  const args = process.argv.slice(2)
  const crawlerName = args[0] || 'arxiv'

  console.log('Knowledge Hub Crawler Runner')
  console.log('=============================\n')

  switch (crawlerName) {
    case 'arxiv': {
      const maxResults = parseInt(args[1] || '5', 10)
      const crawler = new ArxivCrawler(maxResults)
      const stats = await crawler.run()
      console.log('\nFinal stats:', JSON.stringify(stats, null, 2))
      break
    }
    case 's2':
    case 'semantic-scholar': {
      const maxResults = parseInt(args[1] || '5', 10)
      const crawler = new SemanticScholarCrawler(maxResults)
      const stats = await crawler.run()
      console.log('\nFinal stats:', JSON.stringify(stats, null, 2))
      break
    }
    case 'rss': {
      const crawler = new RssNewsCrawler()
      const stats = await crawler.run()
      console.log('\nFinal stats:', JSON.stringify(stats, null, 2))
      break
    }
    case 'all': {
      const count = parseInt(args[1] || '5', 10)
      const crawlers = [new ArxivCrawler(count), new SemanticScholarCrawler(count), new RssNewsCrawler()]
      for (const c of crawlers) {
        await c.run()
        console.log('')
      }
      break
    }
    case 'scheduler': {
      console.log('Starting scheduler (Ctrl+C to stop)...')
      startScheduler()
      process.on('SIGINT', () => { stopScheduler(); process.exit(0) })
      process.on('SIGTERM', () => { stopScheduler(); process.exit(0) })
      break
    }
    default:
      console.log(`Usage: npx tsx src/crawlers/index.ts [crawler] [options]`)
      console.log(`Available crawlers:`)
      console.log(`  arxiv [count=5]       — Latest papers from arXiv`)
      console.log(`  s2 [count=5]          — Papers from Semantic Scholar`)
      console.log(`  rss                   — News from RSS feeds`)
      console.log(`  all [count=5]         — Run all crawlers`)
      console.log(`  scheduler             — Start scheduled crawling`)
      process.exit(1)
  }
}

main().catch(console.error)
