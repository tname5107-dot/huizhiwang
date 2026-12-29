// QQ 频道采集器 — uses Playwright persistent browser context for auto-login
// First run: manual scan QR code → browser state saved to disk
// Subsequent runs: reuse persistent state, no QR code needed
// Session expiry: notify admin via notification service
import { createHash } from 'crypto'
import type { ISourceCollector, SourceItem, CollectorStats } from './interface.js'
import { pool } from '../../../db/pool.js'

interface QqChannelConfig {
  /** QQ 频道网页版 URL */
  channelUrl: string
  /** 持久化浏览器上下文目录 */
  userDataDir: string
  /** 最大滚动次数 */
  maxScrolls: number
}

const DEFAULT_CONFIG: QqChannelConfig = {
  channelUrl: process.env.QQ_CHANNEL_URL || 'https://pd.qq.com/s/example',
  userDataDir: process.env.QQ_CHANNEL_USER_DATA_DIR || './server/.browser-data/qq-channel',
  maxScrolls: 10,
}

export class QqChannelCollector implements ISourceCollector {
  readonly platform = 'qq_channel' as const
  readonly name = 'QQ 频道学生问题采集器'
  private config: QqChannelConfig

  constructor(config?: Partial<QqChannelConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  async collect(since?: Date): Promise<SourceItem[]> {
    // Dynamic import: only load Playwright when this collector is actually used
    let chromium: any
    try {
      chromium = (await import('playwright')).chromium
    } catch {
      console.warn('[QQ Channel] Playwright not installed. Install with: npm i playwright && npx playwright install chromium')
      console.warn('[QQ Channel] Returning empty results. QQ Channel collector requires Playwright.')
      return []
    }

    console.log(`[QQ Channel] Launching browser with persistent context: ${this.config.userDataDir}`)

    const context = await chromium.launchPersistentContext(this.config.userDataDir, {
      headless: true,
      viewport: { width: 1280, height: 900 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    })

    const results: SourceItem[] = []

    try {
      const page = context.pages()[0] || await context.newPage()
      await page.goto(this.config.channelUrl, { waitUntil: 'domcontentloaded', timeout: 30000 })

      // Wait for either logged-in content or login prompt
      await page.waitForTimeout(5000)

      // Check if login is needed (session expired)
      const loginPrompt = await page.$('text=扫码登录')
      if (loginPrompt) {
        console.warn('[QQ Channel] Session expired — needs manual QR code scan. Notification should be sent to admin.')
        // Create a notification about session expiry
        try {
          await pool.query(
            `INSERT INTO notifications (user_id, type, content)
             SELECT id, 'system', 'QQ 频道登录已过期，需要重新扫码登录'
             FROM users WHERE role = 'admin' LIMIT 1`
          )
        } catch {}
        return results
      }

      // Scroll and collect messages
      console.log('[QQ Channel] Logged in — collecting messages...')
      for (let i = 0; i < this.config.maxScrolls; i++) {
        // Extract visible messages
        const newItems = await page.evaluate((sinceDate: string | undefined) => {
          const items: Array<{
            text: string
            timestamp: string
            author: string
            id: string
          }> = []

          // QQ 频道消息选择器（可能随 UI 更新变化）
          const messages = document.querySelectorAll('[class*="message"], [class*="msg-"], .chat-item, .text-normal')
          messages.forEach(msg => {
            const text = msg.textContent?.trim() || ''
            const id = msg.getAttribute('data-msgid') || msg.getAttribute('id') || text.slice(0, 50)

            // Only collect messages that look like questions (contain "?" or "？")
            if (text.length > 10 && (text.includes('?') || text.includes('？') || text.includes('怎么') || text.includes('如何') || text.includes('为什么'))) {
              items.push({
                text: text.slice(0, 1000),
                timestamp: (msg.querySelector('time, [class*="time"]')?.textContent || '').trim(),
                author: (msg.querySelector('[class*="author"], [class*="nick"], [class*="name"]')?.textContent || '匿名').trim(),
                id,
              })
            }
          })

          return items
        }, since?.toISOString())

        for (const msg of newItems) {
          const rawId = createHash('md5').update(`qq:${msg.id}`).digest('hex')
          results.push({
            source: 'qq_channel',
            rawId,
            title: msg.text.slice(0, 200).replace(/[?\s]+$/, ''),
            content: msg.text,
            authorName: msg.author,
            collectedAt: new Date(),
            metadata: {
              channelUrl: this.config.channelUrl,
              timestamp: msg.timestamp,
            },
          })
        }

        // Scroll down to load more
        await page.evaluate(() => window.scrollBy(0, window.innerHeight * 0.8))
        await page.waitForTimeout(1500)
      }

      console.log(`[QQ Channel] Collected ${results.length} question-like messages`)
    } catch (err) {
      console.error('[QQ Channel] Error:', (err as Error).message)
    } finally {
      await context.close()
    }

    return results
  }

  async saveItems(items: SourceItem[]): Promise<CollectorStats> {
    const stats: CollectorStats = { platform: 'qq_channel', total: items.length, inserted: 0, skipped: 0, errors: 0, durationMs: 0 }
    const start = Date.now()

    for (const item of items) {
      try {
        const contentHash = createHash('md5').update(item.content).digest('hex')
        await pool.query(
          `INSERT INTO source_items (source, raw_id, title, content, url, author_name, collected_at, metadata, content_hash)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT (source, raw_id) DO NOTHING`,
          [
            item.source,
            item.rawId,
            item.title.slice(0, 2000),
            item.content.slice(0, 5000),
            null,
            item.authorName || null,
            item.collectedAt.toISOString(),
            JSON.stringify(item.metadata || {}),
            contentHash,
          ]
        )
        stats.inserted++
      } catch (err) {
        stats.errors++
      }
    }

    stats.durationMs = Date.now() - start
    console.log(`[QQ Channel] Done: ${stats.inserted} inserted, ${stats.skipped} skipped, ${stats.errors} errors in ${stats.durationMs}ms`)
    return stats
  }
}
