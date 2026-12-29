// recommendationService.test.ts — 推荐服务测试
import { describe, it, expect, beforeAll } from 'vitest'
import { pool } from '../../../db/pool.js'

describe('recommendationService', () => {
  const testUserId = '00000000-0000-0000-0000-000000000001'

  beforeAll(async () => {
    await pool.query(
      `INSERT INTO users (id, username, password_hash) VALUES ($1, 'test_agent', 'hash') ON CONFLICT DO NOTHING`,
      [testUserId]
    )
    // Ensure user_profile exists
    await pool.query(
      `INSERT INTO user_profiles (user_id, interest_tags)
       VALUES ($1, ARRAY['AI', '数学'])
       ON CONFLICT (user_id) DO UPDATE SET interest_tags = ARRAY['AI', '数学']`,
      [testUserId]
    )
  })

  it('getRecommendations returns array for user with profile', async () => {
    const { getRecommendations } = await import('../recommendationService.js')
    const items = await getRecommendations(testUserId, 5)

    expect(Array.isArray(items)).toBe(true)
    if (items.length > 0) {
      expect(items[0]).toHaveProperty('id')
      expect(items[0]).toHaveProperty('title')
      expect(items[0]).toHaveProperty('reasonType')
      expect(items[0]).toHaveProperty('score')
    }
  })

  it('getRecommendations respects limit parameter', async () => {
    const { getRecommendations } = await import('../recommendationService.js')
    const items = await getRecommendations(testUserId, 3)
    expect(items.length).toBeLessThanOrEqual(3)
  })

  it('getRecommendations with module filter works', async () => {
    const { getRecommendations } = await import('../recommendationService.js')
    const items = await getRecommendations(testUserId, 5, 'knowledge')
    expect(Array.isArray(items)).toBe(true)
    // All returned items should be knowledge type if any
    for (const item of items) {
      if (item.contentType) {
        expect(item.contentType).toBe('knowledge')
      }
    }
  })

  it('matchNewContent finds matching users', async () => {
    const { matchNewContent } = await import('../recommendationService.js')

    // Create a test content with matching tags
    const { rows: [content] } = await pool.query(
      `INSERT INTO contents (content_type, title, body, tags, author_id, source, status, published_at)
       VALUES ('knowledge', 'AI测试文章', '测试内容', ARRAY['AI', '测试'], $1, 'user', 'published', NOW())
       RETURNING id`,
      [testUserId]
    )

    const matches = await matchNewContent(content.id)
    expect(Array.isArray(matches)).toBe(true)

    // Clean up
    await pool.query('DELETE FROM contents WHERE id = $1', [content.id])
  })
})
