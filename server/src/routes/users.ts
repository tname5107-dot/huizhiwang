import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate } from '../middleware/auth.js'

export const usersRouter = Router()

usersRouter.get('/', async (req, res) => {
  try {
    const { search } = req.query
    let sql = 'SELECT id, username, avatar, bio, self_intro, good_at, role FROM users'
    const params: string[] = []

    if (search && typeof search === 'string') {
      params.push(`%${search}%`)
      sql += ` WHERE username ILIKE $1 OR bio ILIKE $1 OR array_to_string(good_at, ',') ILIKE $1`
    }

    sql += ' LIMIT 30'
    const { rows } = await pool.query(sql, params)
    res.json(rows.map(u => ({
      id: u.id, username: u.username, avatar: u.avatar,
      bio: u.bio || '', selfIntro: u.self_intro,
      goodAt: u.good_at || [], role: u.role,
    })))
  } catch (err) {
    res.status(500).json({ error: '获取用户列表失败' })
  }
})

usersRouter.get('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { rows: [user] } = await pool.query(
      'SELECT id, username, avatar, bio, self_intro, good_at, role FROM users WHERE id = $1', [id]
    )
    if (!user) { res.status(404).json({ error: '用户不存在' }); return }

    const { rows: knowledge } = await pool.query(
      "SELECT id, title, status, extra->>'educationLevel' AS \"educationLevel\", extra->>'subject' AS subject, likes_count AS \"likesCount\", comments_count AS \"commentsCount\", created_at AS \"createdAt\" FROM contents WHERE author_id = $1 AND content_type = 'knowledge' ORDER BY created_at DESC LIMIT 20",
      [id]
    )
    const { rows: posts } = await pool.query(
      "SELECT id, title, status, extra->>'type' AS type, likes_count AS \"likesCount\", comments_count AS \"commentsCount\", created_at AS \"createdAt\" FROM contents WHERE author_id = $1 AND content_type IN ('community', 'collaboration') ORDER BY created_at DESC LIMIT 20",
      [id]
    )

    res.json({
      user: {
        id: user.id, username: user.username, avatar: user.avatar,
        bio: user.bio || '', selfIntro: user.self_intro,
        goodAt: user.good_at || [], role: user.role,
      },
      knowledge,
      posts,
    })
  } catch (err) {
    res.status(500).json({ error: '获取用户信息失败' })
  }
})

usersRouter.patch('/:id', authenticate, async (req, res) => {
  try {
    if (req.user!.userId !== req.params.id) {
      res.status(403).json({ error: '只能编辑自己的资料' }); return
    }
    const { bio, selfIntro, goodAt, avatar } = req.body
    const sets: string[] = []
    const params: unknown[] = [req.params.id]
    if (bio !== undefined) { params.push(bio); sets.push(`bio = $${params.length}`) }
    if (selfIntro !== undefined) { params.push(selfIntro); sets.push(`self_intro = $${params.length}`) }
    if (goodAt !== undefined) { params.push(goodAt); sets.push(`good_at = $${params.length}`) }
    if (avatar !== undefined) { params.push(avatar); sets.push(`avatar = $${params.length}`) }
    if (sets.length === 0) { res.status(400).json({ error: '没有要更新的字段' }); return }
    sets.push('updated_at = now()')
    const { rows: [updated] } = await pool.query(
      `UPDATE users SET ${sets.join(', ')} WHERE id = $1 RETURNING id, username, avatar, bio, self_intro, good_at, role`,
      params
    )
    res.json({
      id: updated.id, username: updated.username, avatar: updated.avatar,
      bio: updated.bio || '', selfIntro: updated.self_intro,
      goodAt: updated.good_at || [], role: updated.role,
    })
  } catch (err) {
    res.status(500).json({ error: '更新失败' })
  }
})
