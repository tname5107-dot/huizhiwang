// analyticsService.test.ts — 用户画像服务测试
import { describe, it, expect, beforeAll } from 'vitest'
import { pool } from '../../../db/pool.js'

// Note: These tests require a running test database with user_memories, ai_conversations, ai_messages tables
// Run with: cd server && npx vitest run src/services/agent/__tests__/analyticsService.test.ts

describe('analyticsService', () => {
  const testUserId = '00000000-0000-0000-0000-000000000001'

  beforeAll(async () => {
    // Ensure test user exists
    await pool.query(
      `INSERT INTO users (id, username, password_hash) VALUES ($1, 'test_agent', 'hash') ON CONFLICT DO NOTHING`,
      [testUserId]
    )
  })

  it('buildUserProfile generates default profile for new user', async () => {
    const { buildUserProfile } = await import('../analyticsService.js')
    const profile = await buildUserProfile(testUserId)

    expect(profile).toBeDefined()
    expect(profile.userId).toBe(testUserId)
    expect(Array.isArray(profile.interestTags)).toBe(true)
    expect(Array.isArray(profile.knowledgeGaps)).toBe(true)
    expect(typeof profile.activityLevel).toBe('number')
    expect(profile.activityLevel).toBeGreaterThanOrEqual(0)
    expect(profile.activityLevel).toBeLessThanOrEqual(1)
  })

  it('updateProfileOnActivity updates last_active_at', async () => {
    const { updateProfileOnActivity } = await import('../analyticsService.js')
    await updateProfileOnActivity(testUserId, 'question')

    const { rows: [profile] } = await pool.query(
      'SELECT last_active_at, total_questions FROM user_profiles WHERE user_id = $1',
      [testUserId]
    )
    expect(profile).toBeDefined()
    expect(profile.last_active_at).toBeDefined()
    expect(profile.total_questions).toBeGreaterThanOrEqual(1)
  })

  it('updateProfileOnActivity is idempotent (no crash on re-call)', async () => {
    const { updateProfileOnActivity } = await import('../analyticsService.js')
    // Should not throw
    await expect(updateProfileOnActivity(testUserId, 'conversation')).resolves.toBeUndefined()
  })
})
