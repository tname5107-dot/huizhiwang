import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate, optionalAuth } from '../middleware/auth.js'
import { createNotification } from '../services/notificationService.js'

export const usersRouter = Router()

usersRouter.get('/', async (req, res) => {
  try {
    const { search } = req.query
    let sql = 'SELECT id, username, avatar, bio, self_intro, good_at, role FROM users WHERE deleted_at IS NULL'
    const params: string[] = []

    if (search && typeof search === 'string') {
      params.push(`%${search}%`)
      sql += ` AND (username ILIKE $1 OR bio ILIKE $1 OR array_to_string(good_at, ',') ILIKE $1)`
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

// NOTE: /me/following must be before /:id to prevent "me" matching as an id param
usersRouter.get('/me/following', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT following_id FROM follows WHERE follower_id = $1',
      [req.user!.userId]
    )
    res.json({ ids: rows.map(r => r.following_id) })
  } catch (err) {
    res.status(500).json({ error: '获取关注列表失败' })
  }
})

usersRouter.get('/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params
    const { rows: [user] } = await pool.query(
      'SELECT id, username, avatar, bio, self_intro, good_at, role, email, email_verified FROM users WHERE id = $1', [id]
    )
    if (!user) { res.status(404).json({ error: '用户不存在' }); return }

    const isSelf = req.user?.userId === user.id

    const { rows: knowledge } = await pool.query(
      "SELECT id, title, status, extra->>'educationLevel' AS \"educationLevel\", extra->>'subject' AS subject, likes_count AS \"likesCount\", comments_count AS \"commentsCount\", created_at AS \"createdAt\" FROM contents WHERE author_id = $1 AND content_type = 'knowledge' ORDER BY created_at DESC LIMIT 20",
      [id]
    )
    const { rows: posts } = await pool.query(
      "SELECT id, title, status, extra->>'type' AS type, likes_count AS \"likesCount\", comments_count AS \"commentsCount\", created_at AS \"createdAt\" FROM contents WHERE author_id = $1 AND content_type IN ('community', 'collaboration') ORDER BY created_at DESC LIMIT 20",
      [id]
    )

    const uid = id
    const { rows: [followCounts] } = await pool.query(
      'SELECT (SELECT COUNT(*) FROM follows WHERE following_id = $1)::int AS \"followerCount\", (SELECT COUNT(*) FROM follows WHERE follower_id = $1)::int AS \"followingCount\"',
      [uid]
    )
    let isFollowedByMe = false
    if (req.user?.userId && !isSelf) {
      const { rows: [f] } = await pool.query(
        'SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = $2',
        [req.user.userId, uid]
      )
      isFollowedByMe = !!f
    }

    res.json({
      user: {
        id: user.id, username: user.username, avatar: user.avatar,
        bio: user.bio || '', selfIntro: user.self_intro,
        goodAt: user.good_at || [], role: user.role,
        email: isSelf ? user.email : undefined,
        emailVerified: isSelf ? user.email_verified : undefined,
        followerCount: followCounts?.followerCount || 0,
        followingCount: followCounts?.followingCount || 0,
        isFollowedByMe,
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

// Follow a user
usersRouter.post('/:id/follow', authenticate, async (req, res) => {
  try {
    const targetId = req.params.id
    const userId = req.user!.userId
    if (targetId === userId) { res.status(400).json({ error: '不能关注自己' }); return }

    const { rows: [target] } = await pool.query(
      'SELECT id, deleted_at FROM users WHERE id = $1', [targetId]
    )
    if (!target) { res.status(404).json({ error: '用户不存在' }); return }
    if (target.deleted_at) { res.status(404).json({ error: '用户已注销' }); return }

    // Check if blocked by target
    const { rows: [blocked] } = await pool.query(
      'SELECT 1 FROM blocks WHERE blocker_id = $1 AND blocked_id = $2', [targetId, userId]
    )
    if (blocked) { res.status(403).json({ error: '无法关注该用户' }); return }

    await pool.query(
      'INSERT INTO follows (follower_id, following_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [userId, targetId]
    )

    const { rows: [fromUser] } = await pool.query(
      'SELECT username FROM users WHERE id = $1', [userId]
    )
    createNotification({
      userId: targetId,
      type: 'new_follower',
      fromUserId: userId,
      message: `${fromUser.username} 关注了你`,
      link: `/users/${userId}`,
    })

    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '关注失败' })
  }
})

// Unfollow a user
usersRouter.delete('/:id/follow', authenticate, async (req, res) => {
  try {
    await pool.query(
      'DELETE FROM follows WHERE follower_id = $1 AND following_id = $2',
      [req.user!.userId, req.params.id]
    )
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '取消关注失败' })
  }
})

// Get followers of a user
usersRouter.get('/:id/followers', optionalAuth, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1)
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string) || 20))
    const offset = (page - 1) * limit
    const targetId = req.params.id
    const me = req.user?.userId

    const { rows } = await pool.query(
      `SELECT u.id, u.username, u.avatar, u.bio, f.created_at AS "followedAt"
         ${me ? `, EXISTS(SELECT 1 FROM follows WHERE follower_id = $${me ? 4 : 3} AND following_id = u.id) AS "isFollowedByMe"` : ''}
       FROM follows f JOIN users u ON f.follower_id = u.id
       WHERE f.following_id = $1 AND u.deleted_at IS NULL
       ORDER BY f.created_at DESC LIMIT $2 OFFSET $3`,
      me ? [targetId, limit, offset, me] : [targetId, limit, offset]
    )
    const { rows: [{ count }] } = await pool.query(
      'SELECT COUNT(*) FROM follows WHERE following_id = $1', [targetId]
    )
    res.json({ items: rows, total: Number(count), page, limit })
  } catch (err) {
    res.status(500).json({ error: '获取粉丝列表失败' })
  }
})

// Get who a user follows
usersRouter.get('/:id/following', optionalAuth, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1)
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string) || 20))
    const offset = (page - 1) * limit
    const targetId = req.params.id
    const me = req.user?.userId

    const { rows } = await pool.query(
      `SELECT u.id, u.username, u.avatar, u.bio, f.created_at AS "followedAt"
         ${me ? `, EXISTS(SELECT 1 FROM follows WHERE follower_id = $${me ? 4 : 3} AND following_id = u.id) AS "isFollowedByMe"` : ''}
       FROM follows f JOIN users u ON f.following_id = u.id
       WHERE f.follower_id = $1 AND u.deleted_at IS NULL
       ORDER BY f.created_at DESC LIMIT $2 OFFSET $3`,
      me ? [targetId, limit, offset, me] : [targetId, limit, offset]
    )
    const { rows: [{ count }] } = await pool.query(
      'SELECT COUNT(*) FROM follows WHERE follower_id = $1', [targetId]
    )
    res.json({ items: rows, total: Number(count), page, limit })
  } catch (err) {
    res.status(500).json({ error: '获取关注列表失败' })
  }
})

// Block a user
usersRouter.post('/:id/block', authenticate, async (req, res) => {
  try {
    const targetId = req.params.id
    const userId = req.user!.userId
    if (targetId === userId) { res.status(400).json({ error: '不能屏蔽自己' }); return }

    const { rows: [target] } = await pool.query('SELECT id FROM users WHERE id = $1 AND deleted_at IS NULL', [targetId])
    if (!target) { res.status(404).json({ error: '用户不存在' }); return }

    await pool.query(
      'INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [userId, targetId]
    )
    // Remove follow relations both ways
    await pool.query('DELETE FROM follows WHERE (follower_id = $1 AND following_id = $2) OR (follower_id = $2 AND following_id = $1)', [userId, targetId])
    // Remove friend relation
    await pool.query("DELETE FROM friends WHERE (from_id = $1 AND to_id = $2 OR from_id = $2 AND to_id = $1) AND status = 'accepted'", [userId, targetId])

    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '屏蔽失败' })
  }
})

// Unblock a user
usersRouter.delete('/:id/block', authenticate, async (req, res) => {
  try {
    await pool.query('DELETE FROM blocks WHERE blocker_id = $1 AND blocked_id = $2', [req.user!.userId, req.params.id])
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '取消屏蔽失败' })
  }
})

// Mute a user
usersRouter.post('/:id/mute', authenticate, async (req, res) => {
  try {
    const targetId = req.params.id
    const userId = req.user!.userId
    if (targetId === userId) { res.status(400).json({ error: '不能静音自己' }); return }

    const { rows: [target] } = await pool.query('SELECT id FROM users WHERE id = $1 AND deleted_at IS NULL', [targetId])
    if (!target) { res.status(404).json({ error: '用户不存在' }); return }

    await pool.query(
      'INSERT INTO mutes (muter_id, muted_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [userId, targetId]
    )
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '静音失败' })
  }
})

// Unmute a user
usersRouter.delete('/:id/mute', authenticate, async (req, res) => {
  try {
    await pool.query('DELETE FROM mutes WHERE muter_id = $1 AND muted_id = $2', [req.user!.userId, req.params.id])
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '取消静音失败' })
  }
})
