import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'
import { createApp } from '../app.js'
import { refreshCache } from '../services/autoReview.js'
import type { Express } from 'express'

let app: Express
let testUserToken: string
let testUserId: string
let hiddenContentId: string

const TEST_USER = {
  username: `autohidetest_${Date.now()}`,
  email: `autohide_${Date.now()}@test.com`,
  password: 'testpass123',
}

describe('Auto-hide for forbidden words', () => {
  beforeAll(async () => {
    app = createApp()
    await refreshCache()

    const regRes = await request(app)
      .post('/api/auth/register')
      .send(TEST_USER)
    if (regRes.status === 201 || regRes.status === 200) {
      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({ username: TEST_USER.username, password: TEST_USER.password })
      const cookies = loginRes.headers['set-cookie']
      if (cookies) {
        const tokenCookie = Array.isArray(cookies) ? cookies.find((c: string) => c.startsWith('token=')) : cookies
        testUserToken = typeof tokenCookie === 'string' ? tokenCookie.split(';')[0].replace('token=', '') : ''
      }
      testUserId = loginRes.body?.user?.id || ''
    }
  })

  afterAll(async () => {
    if (hiddenContentId) {
      await request(app)
        .post(`/api/admin/review/${hiddenContentId}`)
        .send({ action: 'delete' })
        .catch(() => {})
    }
  })

  it('POST /api/knowledge with forbidden words sets status to hidden', async () => {
    if (!testUserToken) return

    const res = await request(app)
      .post('/api/knowledge')
      .set('Cookie', [`token=${testUserToken}`])
      .send({
        title: '代考服务测试',
        content: '<p>提供代考服务，保证高分通过</p>',
        summary: '测试自动隐藏',
        educationLevel: 'college',
        subject: '其他',
        tags: ['测试'],
      })

    // Content should be created but hidden
    expect([200, 201]).toContain(res.status)
    expect(res.body).toHaveProperty('id')
    expect(res.body.status).toBe('hidden')
    hiddenContentId = res.body.id
  })

  it('author can see own hidden content in list', async () => {
    if (!testUserToken || !hiddenContentId) return

    const res = await request(app)
      .get('/api/knowledge')
      .set('Cookie', [`token=${testUserToken}`])

    expect(res.status).toBe(200)
    expect(res.body).toHaveProperty('items')
    expect(res.body.items.some((i: { id: string }) => i.id === hiddenContentId)).toBe(true)
  })

  it('unauthenticated users cannot see hidden content in list', async () => {
    if (!hiddenContentId) return

    const res = await request(app)
      .get('/api/knowledge')

    expect(res.status).toBe(200)
    expect(res.body).toHaveProperty('items')
    expect(res.body.items.some((i: { id: string }) => i.id === hiddenContentId)).toBe(false)
  })

  it('author can see own hidden content detail', async () => {
    if (!testUserToken || !hiddenContentId) return

    const res = await request(app)
      .get(`/api/knowledge/${hiddenContentId}`)
      .set('Cookie', [`token=${testUserToken}`])

    expect(res.status).toBe(200)
    expect(res.body.id).toBe(hiddenContentId)
    expect(res.body.status).toBe('hidden')
  })

  it('POST /api/notifications creates notification', async () => {
    if (!testUserToken || !testUserId) return

    const res = await request(app)
      .post('/api/notifications')
      .set('Cookie', [`token=${testUserToken}`])
      .send({
        type: 'review_result',
        message: '测试通知：你的内容已通过审核',
        userId: testUserId,
      })

    expect(res.status).toBe(200)
    expect(res.body).toHaveProperty('id')
    expect(res.body.type).toBe('review_result')
  })
})
