import { pool } from '../db/pool.js'

interface CreateNotificationParams {
  userId: string
  type: string
  fromUserId?: string
  message: string
  link?: string
}

// Centralized notification creation — fire-and-forget, never throws
export function createNotification(params: CreateNotificationParams): void {
  const { userId, type, fromUserId, message, link } = params
  pool.query(
    `INSERT INTO notifications (user_id, type, from_user_id, message, link)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, type, fromUserId || null, message, link || null]
  ).catch(err => console.error('createNotification error:', err))
}

// Notify content author of a new like (only if author != liker)
export function notifyLike(contentId: string, likerId: string, link: string): void {
  pool.query(
    'SELECT author_id FROM contents WHERE id = $1 AND author_id != $2',
    [contentId, likerId]
  ).then(({ rows: [c] }) => {
    if (c) {
      createNotification({
        userId: c.author_id,
        type: 'new_like',
        fromUserId: likerId,
        message: '赞了你的内容',
        link,
      })
    }
  }).catch(() => {})
}
