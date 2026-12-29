// Shared SQL fragments used across content route files

export const AUTHOR_SELECT = `json_build_object(
  'id', u.id, 'username', u.username, 'avatar', u.avatar,
  'bio', COALESCE(u.bio, '知识探索者'), 'selfIntro', u.self_intro,
  'goodAt', u.good_at, 'role', u.role
)`

// Base fields common to all content types (extra is JSONB, individual routes extract specific keys)
export const ITEM_SELECT_BASE = `
  c.id, c.content_type AS "contentType", c.title, c.summary, c.body AS "content",
  c.extra, c.tags, c.status, c.source,
  c.likes_count AS "likesCount", c.comments_count AS "commentsCount",
  c.bookmarks_count AS "bookmarksCount", c.views_count AS "viewsCount",
  c.hotness, c.featured,
  c.created_at AS "createdAt", c.updated_at AS "updatedAt",
  c.published_at AS "publishedAt"
`

export function timeFilter(time: string): string {
  switch (time) {
    case 'today': return "AND c.created_at >= CURRENT_DATE"
    case 'week': return "AND c.created_at >= CURRENT_DATE - INTERVAL '7 days'"
    case 'month': return "AND c.created_at >= CURRENT_DATE - INTERVAL '30 days'"
    case '3months': return "AND c.created_at >= CURRENT_DATE - INTERVAL '90 days'"
    default: return ''
  }
}

export function sortClause(sort: string): string {
  switch (sort) {
    case 'hotness': return 'ORDER BY c.hotness DESC'
    case 'oldest': return 'ORDER BY c.created_at ASC'
    default: return 'ORDER BY c.created_at DESC'
  }
}

// Atomic bookmark toggle using CTE (same pattern as likes atomic toggle)
export const ATOMIC_BOOKMARK_TOGGLE = `
  WITH removed AS (
    DELETE FROM bookmarks WHERE user_id = $1 AND content_id = $2
    RETURNING 1 AS n
  ),
  inserted AS (
    INSERT INTO bookmarks (user_id, content_id)
    SELECT $1, $2 WHERE NOT EXISTS (SELECT 1 FROM removed)
    ON CONFLICT (user_id, content_id) DO NOTHING
    RETURNING 1 AS n
  ),
  delta AS (
    SELECT CASE
      WHEN EXISTS (SELECT 1 FROM removed) THEN -1
      WHEN EXISTS (SELECT 1 FROM inserted) THEN 1
      ELSE 0
    END AS d
  )
  UPDATE contents SET bookmarks_count = GREATEST(bookmarks_count + (SELECT d FROM delta), 0)
  WHERE id = $2 AND (SELECT d FROM delta) != 0
  RETURNING (SELECT d FROM delta) AS delta
`

// Atomic like toggle using CTE
export const ATOMIC_LIKE_TOGGLE = `
  WITH removed AS (
    DELETE FROM likes WHERE user_id = $1 AND content_id = $2
    RETURNING 1 AS n
  ),
  inserted AS (
    INSERT INTO likes (user_id, content_id)
    SELECT $1, $2 WHERE NOT EXISTS (SELECT 1 FROM removed)
    ON CONFLICT (user_id, content_id) DO NOTHING
    RETURNING 1 AS n
  ),
  delta AS (
    SELECT CASE
      WHEN EXISTS (SELECT 1 FROM removed) THEN -1
      WHEN EXISTS (SELECT 1 FROM inserted) THEN 1
      ELSE 0
    END AS d
  )
  UPDATE contents SET likes_count = GREATEST(likes_count + (SELECT d FROM delta), 0)
  WHERE id = $2 AND (SELECT d FROM delta) != 0
  RETURNING (SELECT d FROM delta) AS delta
`

// Shared comment query — recursive CTE returns all comments (top-level + 1 level of replies)
export const COMMENT_TREE_QUERY = `
  WITH RECURSIVE comment_tree AS (
    SELECT cm.id, cm.body AS content, cm.parent_id AS "parentId", cm.created_at AS "createdAt",
           cm.upvotes, cm.downvotes, 0 AS depth,
           json_build_object('id', u.id, 'username', u.username, 'avatar', u.avatar,
             'bio', COALESCE(u.bio, ''), 'selfIntro', u.self_intro,
             'goodAt', u.good_at, 'role', u.role) AS author
    FROM comments cm JOIN users u ON cm.author_id = u.id
    WHERE cm.content_id = $1 AND cm.parent_id IS NULL

    UNION ALL

    SELECT cm.id, cm.body AS content, cm.parent_id AS "parentId", cm.created_at AS "createdAt",
           cm.upvotes, cm.downvotes, ct.depth + 1,
           json_build_object('id', u.id, 'username', u.username, 'avatar', u.avatar,
             'bio', COALESCE(u.bio, ''), 'selfIntro', u.self_intro,
             'goodAt', u.good_at, 'role', u.role) AS author
    FROM comments cm
    JOIN users u ON cm.author_id = u.id
    JOIN comment_tree ct ON cm.parent_id = ct.id
    WHERE ct.depth < 1
  )
  SELECT * FROM comment_tree ORDER BY depth, "createdAt" ASC
`

// Comment vote toggle — returns previous/current vote state for counter adjustment
export const COMMENT_VOTE_TOGGLE_SQL = `
  WITH existing AS (
    SELECT vote_type FROM comment_votes WHERE user_id = $1 AND comment_id = $2
  ),
  deleted AS (
    DELETE FROM comment_votes WHERE user_id = $1 AND comment_id = $2
    RETURNING vote_type
  ),
  inserted AS (
    INSERT INTO comment_votes (user_id, comment_id, vote_type)
    SELECT $1, $2, $3
    WHERE (SELECT vote_type FROM existing) IS DISTINCT FROM $3
    RETURNING vote_type
  )
  SELECT
    (SELECT vote_type FROM existing) AS "previousVote",
    (SELECT vote_type FROM inserted) AS "newVote",
    (SELECT vote_type FROM existing) IS NOT NULL AND
    (SELECT vote_type FROM existing) = $3 AS "removed"
`
