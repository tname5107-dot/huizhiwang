import cron, { ScheduledTask } from 'node-cron'
import { refreshCache } from '../services/autoReview.js'
import { ArxivCrawler } from './arxiv.js'
import { SemanticScholarCrawler } from './semantic-scholar.js'
import { RssNewsCrawler } from './rss-news.js'

let jobs: ScheduledTask[] = []

export function startScheduler(): void {
  console.log('[Scheduler] Starting content acquisition scheduler...')

  // Refresh keyword cache every 30 minutes
  jobs.push(cron.schedule('*/30 * * * *', async () => {
    console.log('[Scheduler] Refreshing keyword cache...')
    await refreshCache()
  }))

  // Update hotness scores every hour
  jobs.push(cron.schedule('0 * * * *', async () => {
    console.log('[Scheduler] Updating hotness scores...')
    try {
      const { pool } = await import('../db/pool.js')
      await pool.query('SELECT update_hotness()')
      console.log('[Scheduler] Hotness scores updated')
    } catch (err) {
      console.error('[Scheduler] Hotness update failed:', err)
    }
  }))

  // arXiv: daily at 3:00 AM
  jobs.push(cron.schedule('0 3 * * *', async () => {
    try {
      console.log('[Scheduler] Running arXiv crawler...')
      const crawler = new ArxivCrawler(10)
      await crawler.run()
    } catch (err) {
      console.error('[Scheduler] arXiv crawler failed:', err)
    }
  }))

  // Semantic Scholar: daily at 4:00 AM
  jobs.push(cron.schedule('0 4 * * *', async () => {
    try {
      console.log('[Scheduler] Running Semantic Scholar crawler...')
      const crawler = new SemanticScholarCrawler(10)
      await crawler.run()
    } catch (err) {
      console.error('[Scheduler] Semantic Scholar crawler failed:', err)
    }
  }))

  // RSS News: every 6 hours
  jobs.push(cron.schedule('0 */6 * * *', async () => {
    try {
      console.log('[Scheduler] Running RSS News crawler...')
      const crawler = new RssNewsCrawler()
      await crawler.run()
    } catch (err) {
      console.error('[Scheduler] RSS News crawler failed:', err)
    }
  }))

  console.log(`[Scheduler] Started ${jobs.length} scheduled jobs`)
}

export function stopScheduler(): void {
  for (const job of jobs) {
    job.stop()
  }
  jobs = []
  console.log('[Scheduler] All jobs stopped')
}
