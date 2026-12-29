import { pool } from '../db/pool.js'
import { auditContent, auditText, type AuditResult } from './autoReview.js'
import { sanitizeText } from '../utils/sanitize.js'

// ── Types ──

export interface CreateContentInput {
  contentType: 'knowledge' | 'community' | 'collaboration' | 'news'
  title: string
  body: string
  summary?: string
  tags?: string[]
  extra: Record<string, unknown>
  authorId: string
  source?: 'user' | 'admin' | 'crawler'
  skipAudit?: boolean  // only for crawler bulk imports that were pre-audited
}

export interface UpdateContentInput {
  title?: string
  body?: string
  summary?: string
  tags?: string[]
  extra?: Record<string, unknown>
}

const AUTHOR_SELECT = `json_build_object(
  'id', u.id, 'username', u.username, 'avatar', u.avatar,
  'bio', COALESCE(u.bio, '知识探索者'), 'selfIntro', u.self_intro,
  'goodAt', u.good_at, 'role', u.role
)`

const ITEM_SELECT = `
  c.id, c.content_type AS "contentType", c.title, c.summary, c.body AS "content",
  c.extra, c.tags, c.status, c.source,
  c.likes_count AS "likesCount", c.comments_count AS "commentsCount",
  c.bookmarks_count AS "bookmarksCount", c.views_count AS "viewsCount",
  c.hotness, c.featured,
  c.created_at AS "createdAt", c.updated_at AS "updatedAt",
  c.published_at AS "publishedAt"
`

function modulePath(contentType: string): string {
  return contentType === 'knowledge' ? 'zhizhiwu' : contentType
}

async function fetchItem(id: string) {
  const { rows: [item] } = await pool.query(
    `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
     FROM contents c JOIN users u ON c.author_id = u.id WHERE c.id = $1`,
    [id]
  )
  return item
}

// ── Create Content ──

export async function createContent(input: CreateContentInput) {
  const { contentType, title, body, summary, tags, extra, authorId, source = 'user', skipAudit = false } = input

  // Sanitize text inputs to prevent encoding issues
  const cleanTitle = sanitizeText(title)
  const cleanBody = sanitizeText(body || '')
  const cleanSummary = sanitizeText(summary || '')
  const cleanTags = (tags || []).map(t => sanitizeText(t))

  let status = 'published'
  let reviewResult: AuditResult | null = null

  if (!skipAudit) {
    reviewResult = auditContent({
      title: cleanTitle,
      body: cleanBody,
      summary: cleanSummary,
      tags: cleanTags,
    })

    if (reviewResult.decision === 'reject') {
      status = 'hidden'
    } else if (reviewResult.decision === 'escalate') {
      status = 'pending'
    }
  }

  const { rows: [row] } = await pool.query(
    `INSERT INTO contents (content_type, title, summary, body, extra, tags, author_id, source, status, published_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING id`,
    [contentType, cleanTitle, cleanSummary, cleanBody, JSON.stringify(extra),
     cleanTags, authorId, source, status,
     status === 'published' ? new Date().toISOString() : null]
  )

  // Write review log
  const reviewAction = status === 'hidden' ? 'auto_hide' : status === 'pending' ? 'escalate' : 'auto_approve'
  await pool.query(
    `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_type, reason)
     VALUES ($1, $2, 'pending', $3, 'auto', $4)`,
    [row.id, reviewAction, status, reviewResult?.reason || '自动审核通过']
  )

  // Notify author if hidden
  if (status === 'hidden' && reviewResult) {
    const parts: string[] = []
    if (reviewResult.matchedKeywords?.length) {
      parts.push(`违禁词：${reviewResult.matchedKeywords.join('、')}`)
    }
    if (reviewResult.matchedItems?.length) {
      parts.push(`命中 ${reviewResult.matchedItems.length} 条禁止规则`)
    }
    const detail = parts.length > 0 ? parts.join('；') : '包含违禁内容'
    pool.query(
      `INSERT INTO notifications (user_id, type, message, link)
       VALUES ($1, 'content_hidden', $2, $3)`,
      [authorId,
       `你的《${cleanTitle}》因${detail}已被系统隐藏，请修改后重新提交或联系管理员申诉`,
       `/${modulePath(contentType)}/${row.id}?edit=1`]
    ).catch(() => {})
  }

  // Auto-index for RAG when content is published (fire-and-forget, non-blocking)
  if (status === 'published') {
    import('./knowledgeSync/indexer.js').then(({ indexContent }) => {
      indexContent(row.id).catch(err => console.error('Auto-index failed:', err))
    }).catch(() => {})

    // Auto-generate images for column articles (fire-and-forget, non-blocking)
    if ((contentType as string) === 'column') {
      import('./ai/imageGenerator.js').then(({ generateArticleImages }) => {
        const extraOutline = (extra as Record<string, unknown> | undefined)?.outline as
          { chapters?: Array<{ heading: string; keyPoints: string[] }> } | undefined
        generateArticleImages({
          contentId: row.id,
          title: cleanTitle,
          chapters: extraOutline?.chapters,
          summary: cleanBody?.slice(0, 500),
        }).catch(err => console.error('Auto image-gen failed:', err))
      }).catch(() => {})
    }

    // Active agent: match interested users and push reminders (fire-and-forget)
    import('./agent/recommendationService.js').then(({ matchNewContent }) => {
      matchNewContent(row.id).then(matches => {
        matches.slice(0, 50).forEach(m => {
          import('./agent/reminderService.js').then(({ createContentMatchReminder }) => {
            createContentMatchReminder(m.userId, row.id, m.reason).catch(() => {})
          }).catch(() => {})
        })
      }).catch(() => {})
    }).catch(() => {})
  }

  return fetchItem(row.id)
}

// ── Update Content ──

export async function updateContent(
  id: string,
  input: UpdateContentInput,
  userId: string,
  role: 'user' | 'admin'
) {
  const { title, body, summary, tags, extra } = input

  // Fetch current content
  const { rows: [content] } = await pool.query(
    'SELECT author_id AS "authorId", status FROM contents WHERE id = $1',
    [id]
  )
  if (!content) throw Object.assign(new Error('内容不存在'), { statusCode: 404 })

  const isAdmin = role === 'admin'
  const isAuthor = userId === content.authorId

  if (!isAdmin && !isAuthor) {
    throw Object.assign(new Error('无权编辑此内容'), { statusCode: 403 })
  }
  if (!isAdmin && content.status === 'appealing') {
    throw Object.assign(new Error('申诉中的内容暂时无法编辑'), { statusCode: 403 })
  }

  // Build UPDATE
  const updates: string[] = []
  const params: unknown[] = []
  let idx = 1

  if (title !== undefined) { updates.push(`title = $${idx++}`); params.push(title) }
  if (body !== undefined) { updates.push(`body = $${idx++}`); params.push(body) }
  if (summary !== undefined) { updates.push(`summary = $${idx++}`); params.push(summary) }
  if (tags !== undefined) { updates.push(`tags = $${idx++}`); params.push(tags) }
  if (extra !== undefined) {
    updates.push(`extra = extra || $${idx++}::jsonb`)
    params.push(JSON.stringify(extra))
  }
  updates.push(`updated_at = now()`)

  if (isAdmin) {
    params.push(id)
    await pool.query(
      `UPDATE contents SET ${updates.join(', ')} WHERE id = $${idx}`,
      params
    )
    await pool.query(
      `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_id, operator_type, reason)
       VALUES ($1, 'admin_edit', $2, $2, $3, 'manual', '管理员编辑')`,
      [id, content.status, userId]
    )
  } else {
    // User edit: re-run audit on ALL fields
    updates.push(`status = 'pending'`)
    params.push(id)
    await pool.query(
      `UPDATE contents SET ${updates.join(', ')} WHERE id = $${idx}`,
      params
    )

    const auditResult = auditContent({
      title: title ?? '',
      body: body ?? '',
      summary: summary ?? '',
      tags: tags ?? [],
    })

    let newStatus = 'pending'
    let reviewAction = 'edit'
    if (auditResult.decision === 'reject') {
      newStatus = 'hidden'
      reviewAction = 'edit_hidden'
    } else if (auditResult.decision === 'escalate') {
      newStatus = 'flagged'
      reviewAction = 'edit_flagged'
    } else {
      newStatus = 'published'
    }

    await pool.query('UPDATE contents SET status = $1, updated_at = now() WHERE id = $2', [newStatus, id])

    // Re-index for RAG if status transitions to published (fire-and-forget)
    if (newStatus === 'published') {
      import('./knowledgeSync/indexer.js').then(({ indexContent }) => {
        indexContent(id).catch(err => console.error('Re-index failed:', err))
      }).catch(() => {})

      // Active agent: match interested users and push reminders (fire-and-forget)
      import('./agent/recommendationService.js').then(({ matchNewContent }) => {
        matchNewContent(id).then(matches => {
          matches.slice(0, 50).forEach(m => {
            import('./agent/reminderService.js').then(({ createContentMatchReminder }) => {
              createContentMatchReminder(m.userId, id, m.reason).catch(() => {})
            }).catch(() => {})
          })
        }).catch(() => {})
      }).catch(() => {})
    }

    await pool.query(
      `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_id, operator_type, reason)
       VALUES ($1, $2, $3, $4, $5, 'auto', $6)`,
      [id, reviewAction, content.status, newStatus, userId, auditResult.reason || '用户编辑后重新审核']
    )
  }

  // Return updated content
  const { rows: [updated] } = await pool.query(
    `SELECT c.id, c.content_type AS "contentType", c.title, c.summary, c.body,
            c.extra, c.tags, c.status, c.source, c.author_id AS "authorId",
            c.created_at AS "createdAt", c.updated_at AS "updatedAt",
            c.likes_count AS "likesCount", c.comments_count AS "commentsCount",
            c.bookmarks_count AS "bookmarksCount", c.views_count AS "viewsCount",
            c.hotness, c.featured
     FROM contents c WHERE c.id = $1`,
    [id]
  )
  return updated
}

// ── Create Comment ──

export async function createComment(
  contentId: string,
  body: string,
  authorId: string,
  contentType?: string,
  parentId?: string | null,
) {
  if (!body?.trim()) throw Object.assign(new Error('评论不能为空'), { statusCode: 400 })

  const cleanBody = sanitizeText(body)
  const auditResult = auditText(cleanBody)
  if (auditResult.decision === 'reject') {
    throw Object.assign(
      new Error(`评论包含违禁内容：${auditResult.matchedKeywords.join('、')}`),
      { statusCode: 422 }
    )
  }

  // Enforce 2-level depth limit for nested replies
  if (parentId) {
    const { rows: [parent] } = await pool.query(
      `SELECT parent_id AS "parentId", author_id AS "authorId" FROM comments WHERE id = $1`,
      [parentId]
    )
    if (!parent) throw Object.assign(new Error('父评论不存在'), { statusCode: 404 })
    if (parent.parentId) {
      throw Object.assign(new Error('不支持三级嵌套回复'), { statusCode: 400 })
    }
  }

  const { rows: [comment] } = await pool.query(
    `INSERT INTO comments (content_id, author_id, body, parent_id) VALUES ($1, $2, $3, $4)
     RETURNING id, body AS content, parent_id AS "parentId", created_at AS "createdAt",
               upvotes, downvotes`,
    [contentId, authorId, cleanBody, parentId || null]
  )

  await pool.query('UPDATE contents SET comments_count = comments_count + 1 WHERE id = $1', [contentId])

  if (parentId) {
    // Reply: notify the parent comment's author (not the content author)
    const { rows: [parentRow] } = await pool.query(
      `SELECT author_id FROM comments WHERE id = $1 AND author_id != $2`,
      [parentId, authorId]
    )
    if (parentRow) {
      pool.query(
        `INSERT INTO notifications (user_id, type, from_user_id, message, link)
         VALUES ($1, 'comment_reply', $2, $3, $4)`,
        [parentRow.author_id, authorId, '回复了你的评论', `/${modulePath(contentType || 'knowledge')}/${contentId}`]
      ).catch(() => {})
    }
  } else {
    // Top-level comment: notify content author
    pool.query(
      `SELECT author_id FROM contents WHERE id = $1 AND author_id != $2`,
      [contentId, authorId]
    ).then(({ rows: [c] }) => {
      if (c) {
        pool.query(
          `INSERT INTO notifications (user_id, type, from_user_id, message, link)
           VALUES ($1, 'new_comment', $2, $3, $4)`,
          [c.author_id, authorId, '评论了你的内容', `/${modulePath(contentType || 'knowledge')}/${contentId}`]
        ).catch(() => {})
      }
    }).catch(() => {})
  }

  const { rows: [user] } = await pool.query(
    'SELECT id, username, avatar, bio, self_intro, good_at, role FROM users WHERE id = $1',
    [authorId]
  )

  return {
    ...comment,
    author: {
      id: user.id, username: user.username, avatar: user.avatar,
      bio: user.bio || '', selfIntro: user.self_intro, goodAt: user.good_at || [], role: user.role,
    },
    replies: [],
    userVote: null,
  }
}

// ── Build Comment Tree ──
// Converts flat rows from COMMENT_TREE_QUERY into nested Comment[] structure

interface FlatCommentRow {
  id: string
  content: string
  parentId: string | null
  createdAt: string
  upvotes: number
  downvotes: number
  author: Record<string, unknown>
}

export function buildCommentTree(flatRows: FlatCommentRow[]) {
  const map = new Map<string, Record<string, unknown>>()
  const roots: Record<string, unknown>[] = []

  for (const row of flatRows) {
    const comment: Record<string, unknown> = {
      id: row.id,
      content: row.content,
      parentId: row.parentId,
      createdAt: row.createdAt,
      upvotes: row.upvotes,
      downvotes: row.downvotes,
      userVote: null,
      author: row.author,
      replies: [],
    }
    map.set(comment.id as string, comment)

    if (row.parentId) {
      const parent = map.get(row.parentId)
      if (parent) (parent.replies as Record<string, unknown>[]).push(comment)
    } else {
      roots.push(comment)
    }
  }

  return roots
}

// ── Create Answer (community question answer) ──

export async function createAnswer(parentId: string, body: string, authorId: string) {
  if (!body?.trim()) throw Object.assign(new Error('回答不能为空'), { statusCode: 400 })

  const cleanBody = sanitizeText(body)
  const auditResult = auditText(cleanBody)
  let status = 'published'

  if (auditResult.decision === 'reject') {
    status = 'hidden'
  } else if (auditResult.decision === 'escalate') {
    status = 'pending'
  }

  const { rows: [answer] } = await pool.query(
    `INSERT INTO contents (content_type, title, body, extra, author_id, source, status, published_at)
     VALUES ('community', '回答', $1, $2, $3, 'user', $4, $5)
     RETURNING id`,
    [cleanBody, JSON.stringify({ isAnswer: 'true', parentId }), authorId, status,
     status === 'published' ? new Date().toISOString() : null]
  )

  if (status !== 'published') {
    const reviewAction = status === 'hidden' ? 'auto_hide' : 'escalate'
    await pool.query(
      `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_type, reason)
       VALUES ($1, $2, 'pending', $3, 'auto', $4)`,
      [answer.id, reviewAction, status, auditResult.reason]
    )
  }

  await pool.query('UPDATE contents SET comments_count = comments_count + 1 WHERE id = $1', [parentId])

  // Notify post author
  pool.query(
    `SELECT author_id FROM contents WHERE id = $1 AND author_id != $2`,
    [parentId, authorId]
  ).then(({ rows: [c] }) => {
    if (c) {
      pool.query(
        `INSERT INTO notifications (user_id, type, from_user_id, message, link)
         VALUES ($1, 'new_answer', $2, $3, $4)`,
        [c.author_id, authorId, '回答了你的帖子', `/community/${parentId}`]
      ).catch(() => {})
    }
  }).catch(() => {})

  return fetchItem(answer.id)
}

// ── Apply for collaboration ──

export async function createApplication(requestId: string, message: string, applicantId: string) {
  const client = await pool.connect()
  try {
    const { rows: [content] } = await client.query(
      "SELECT id, author_id, status FROM contents WHERE id = $1 AND content_type = 'collaboration' FOR UPDATE",
      [requestId]
    )
    if (!content) throw Object.assign(new Error('协作需求不存在'), { statusCode: 404 })
    if (content.author_id === applicantId) throw Object.assign(new Error('不能申请自己的需求'), { statusCode: 400 })
    if (content.status !== 'published') throw Object.assign(new Error('该需求已关闭'), { statusCode: 400 })

    // Audit the application message
    const cleanMessage = sanitizeText(message || '')
    if (cleanMessage.trim()) {
      const auditResult = auditText(cleanMessage)
      if (auditResult.decision === 'reject') {
        throw Object.assign(
          new Error(`申请消息包含违禁内容：${auditResult.matchedKeywords.join('、')}`),
          { statusCode: 422 }
        )
      }
    }

    try {
      const { rows: [app] } = await client.query(
        `INSERT INTO collaboration_applications (request_id, applicant_id, message)
         VALUES ($1, $2, $3) RETURNING *`,
        [requestId, applicantId, cleanMessage]
      )

      // Notify publisher (outside transaction)
      pool.query(`SELECT author_id FROM contents WHERE id = $1`, [requestId])
        .then(({ rows: [c] }) => {
          if (c) pool.query(
            `INSERT INTO notifications (user_id, type, from_user_id, message, link)
             VALUES ($1, 'new_application', $2, $3, $4)`,
            [c.author_id, applicantId, '有人申请了你的协作需求', `/collaboration/${requestId}`]
          ).catch(() => {})
        }).catch(() => {})

      return app
    } catch (err: any) {
      if (err?.code === '23505') {
        throw Object.assign(new Error('您已申请过该需求'), { statusCode: 409 })
      }
      throw err
    }
  } finally {
    client.release()
  }
}
