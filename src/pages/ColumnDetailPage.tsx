import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useAuthStore } from '@/store/authStore'
import type { ColumnArticle, Comment as CommentType } from '@/types'
import { STATUS_LABELS, STATUS_COLORS } from '@/types'
import { SkeletonCard, EmptyState, ErrorRetry, CommentCard } from '@/components/common'
import { BookOpen, Heart, Bookmark, MessageCircle, Eye, ArrowLeft, Send, Image as ImageIcon } from 'lucide-react'
import { ArticleAIChat } from '@/components/ai/ArticleAIChat'

/** Extract generated images from article extra field */
function getGeneratedImages(article: ColumnArticle): Array<{ url: string; suffix: string }> {
  const images = article.extra?.generated_images
  if (!images || !Array.isArray(images)) return []
  return images.map(img => ({
    url: `data:${img.mimeType || 'image/png'};base64,${img.base64}`,
    suffix: img.suffix,
  }))
}

export function ColumnDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuthStore()
  const [article, setArticle] = useState<ColumnArticle | null>(null)
  const [comments, setComments] = useState<CommentType[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [commentText, setCommentText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [liked, setLiked] = useState(false)
  const [bookmarked, setBookmarked] = useState(false)

  useEffect(() => {
    setLoading(true)
    setError(null)
    Promise.all([
      fetch(`/api/column/${id}`).then(r => {
        if (!r.ok) throw new Error(r.status === 404 ? '文章不存在' : '加载失败')
        return r.json()
      }),
      fetch(`/api/column/${id}/comments`).then(r => r.json()),
    ])
      .then(([articleData, commentsData]) => {
        setArticle(articleData)
        setComments(commentsData)
      })
      .catch(err => {
        console.error('ColumnDetailPage:', err)
        setError(err.message)
      })
      .finally(() => setLoading(false))
  }, [id])

  const handleLike = async () => {
    if (!user) return
    const r = await fetch(`/api/column/${id}/like`, { method: 'POST' })
    if (r.ok) {
      const { liked: newLiked } = await r.json()
      setLiked(newLiked)
      setArticle(prev => prev ? { ...prev, likesCount: prev.likesCount + (newLiked ? 1 : -1) } : null)
    }
  }

  const handleBookmark = async () => {
    if (!user) return
    const r = await fetch(`/api/column/${id}/bookmark`, { method: 'POST' })
    if (r.ok) {
      const { bookmarked: newBookmarked } = await r.json()
      setBookmarked(newBookmarked)
    }
  }

  const submitComment = async (body: string, parentId?: string) => {
    if (!user) return
    setSubmitting(true)
    try {
      const r = await fetch(`/api/column/${id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: body, parentId }),
      })
      if (!r.ok) throw new Error('评论失败')
      const newC = await r.json()
      if (parentId) {
        setComments(prev => addReply(prev, parentId, newC))
      } else {
        setComments(prev => [...prev, newC])
      }
    } catch (err) {
      console.error('Comment failed:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const handleComment = async () => {
    if (!commentText.trim()) return
    await submitComment(commentText)
    setCommentText('')
  }

  const handleReply = async (parentId: string, body: string) => {
    await submitComment(body, parentId)
  }

  const handleVote = async (commentId: string, vote: 'up' | 'down') => {
    const prevComments = JSON.parse(JSON.stringify(comments))
    applyVoteOptimistic(comments, commentId, vote)
    setComments([...comments])

    try {
      const res = await fetch(`/api/column/${id}/comments/${commentId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vote }),
      })
      if (!res.ok) throw new Error('Vote failed')
      const result = await res.json()
      applyVoteResult(comments, commentId, result)
      setComments([...comments])
    } catch {
      setComments(prevComments)
    }
  }

  const totalCommentCount = countAll(comments)

  if (loading) return <SkeletonCard />
  if (error) return <ErrorRetry message={error} onRetry={() => window.location.reload()} />
  if (!article) return <EmptyState icon={BookOpen} title="文章不存在" />

  const outline = article.outline

  return (
    <div className="max-w-3xl mx-auto">
      {/* Back link */}
      <Link to="/column" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowLeft className="w-4 h-4" />
        返回专栏列表
      </Link>

      {/* Article header */}
      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="outline" className="text-xs">专栏</Badge>
            {article.status !== 'published' && (
              <Badge className={`text-xs ${STATUS_COLORS[article.status || 'pending']}`}>
                {STATUS_LABELS[article.status || 'pending']}
              </Badge>
            )}
            {article.hotScore != null && (
              <Badge variant="secondary" className="text-xs">🔥 {article.hotScore}</Badge>
            )}
          </div>
          <h1 className="text-2xl font-bold font-heading">{article.title}</h1>
          {article.sourceQuestion && (
            <p className="text-sm text-muted-foreground mt-2 italic">
              📝 原问题：{article.sourceQuestion}
            </p>
          )}
          <div className="flex items-center gap-3 mt-3">
            <Avatar className="h-8 w-8">
              <AvatarImage src={article.author?.avatar} />
              <AvatarFallback>{article.author?.username?.[0]}</AvatarFallback>
            </Avatar>
            <div className="text-sm">
              <span className="font-medium">{article.author?.username}</span>
              <span className="text-muted-foreground ml-2">
                {new Date(article.publishedAt || article.createdAt).toLocaleDateString('zh-CN')}
              </span>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Article content */}
      <Card className="mb-6">
        <CardContent className="pt-6">
          <div
            className="prose prose-neutral dark:prose-invert max-w-none"
            dangerouslySetInnerHTML={{ __html: formatContent(article.content) }}
          />
          {article.aiPipelineVersion && (
            <p className="text-xs text-muted-foreground mt-8 pt-4 border-t">
              🤖 本文由 AI 辅助生成（流水线 v{article.aiPipelineVersion}），经人工审核后发布
            </p>
          )}
        </CardContent>
      </Card>

      {/* Action bar */}
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" size="sm" onClick={handleLike} className={liked ? 'text-[#EF4444]' : ''}>
          <Heart className={`w-4 h-4 mr-1 ${liked ? 'fill-current' : ''}`} />
          {article.likesCount}
        </Button>
        <Button variant="ghost" size="sm" onClick={handleBookmark} className={bookmarked ? 'text-yellow-500' : ''}>
          <Bookmark className={`w-4 h-4 mr-1 ${bookmarked ? 'fill-current' : ''}`} />
          收藏
        </Button>
        <span className="text-sm text-muted-foreground">
          <MessageCircle className="w-4 h-4 inline mr-1" />
          {article.commentsCount} 评论
        </span>
        <span className="text-sm text-muted-foreground">
          <Eye className="w-4 h-4 inline mr-1" />
          {article.viewsCount} 阅读
        </span>
      </div>

      {/* Generated images gallery */}
      {(() => {
        const genImages = getGeneratedImages(article)
        if (genImages.length === 0) return null
        const hero = genImages.find(img => img.suffix === 'hero')
        const chapters = genImages.filter(img => img.suffix.startsWith('chapter-'))
        return (
          <Card className="mb-6">
            <CardHeader>
              <h3 className="font-semibold flex items-center gap-2">
                <ImageIcon className="w-4 h-4" />
                文章插图
              </h3>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {hero && (
                  <div className="rounded-lg overflow-hidden border border-border/50">
                    <img
                      src={hero.url}
                      alt="文章封面图"
                      className="w-full h-auto"
                      loading="lazy"
                    />
                    <p className="text-xs text-muted-foreground text-center py-2 bg-muted/30">封面图</p>
                  </div>
                )}
                {chapters.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {chapters.map((img, i) => (
                      <div key={img.suffix} className="rounded-lg overflow-hidden border border-border/50">
                        <img
                          src={img.url}
                          alt={`章节 ${i + 1} 插图`}
                          className="w-full h-auto"
                          loading="lazy"
                        />
                        <p className="text-xs text-muted-foreground text-center py-1.5 bg-muted/30">
                          章节 {i + 1} 插图
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {article.aiPipelineVersion && (
                <p className="text-xs text-muted-foreground mt-4 pt-3 border-t">
                  🤖 图片由 AI 辅助生成
                </p>
              )}
            </CardContent>
          </Card>
        )
      })()}

      {/* Outline (if available) */}
      {outline && typeof outline === 'object' && outline.chapters?.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <h3 className="font-semibold">📋 本文提纲</h3>
          </CardHeader>
          <CardContent>
            <ol className="list-decimal list-inside space-y-1">
              {outline.chapters.map((ch: { heading: string; keyPoints: string[] }, i: number) => (
                <li key={i} className="text-sm">
                  <span className="font-medium">{ch.heading}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}

      {/* Article-embedded AI Q&A */}
      <div className="mb-6">
        <ArticleAIChat contentId={article.id} articleTitle={article.title} />
      </div>

      {/* Comments section */}
      <Card>
        <CardHeader>
          <h3 className="font-semibold">评论 ({totalCommentCount})</h3>
        </CardHeader>
        <CardContent className="space-y-4">
          {user ? (
            <div className="flex gap-3">
              <Textarea
                placeholder="写下你的想法..."
                value={commentText}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setCommentText(e.target.value)}
                className="flex-1 min-h-[80px]"
              />
              <Button
                size="sm"
                onClick={handleComment}
                disabled={!commentText.trim() || submitting}
                className="shrink-0"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              <Link to="/login" className="text-primary hover:underline">登录</Link>后即可评论
            </p>
          )}

          {comments.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">暂无评论，来抢沙发吧</p>
          ) : (
            comments.map(c => (
              <CommentCard
                key={c.id}
                comment={c}
                currentUser={user ? { id: user.id, username: user.username, avatar: user.avatar } : null}
                onReply={handleReply}
                onVote={handleVote}
              />
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function countAll(comments: CommentType[]): number {
  let count = 0
  for (const c of comments) {
    count++
    if (c.replies?.length) count += countAll(c.replies)
  }
  return count
}

function addReply(comments: CommentType[], parentId: string, newReply: CommentType): CommentType[] {
  return comments.map(c => {
    if (c.id === parentId) return { ...c, replies: [...c.replies, newReply] }
    if (c.replies?.length) return { ...c, replies: addReply(c.replies, parentId, newReply) }
    return c
  })
}

function applyVoteOptimistic(comments: CommentType[], commentId: string, vote: 'up' | 'down') {
  for (const c of comments) {
    if (c.id === commentId) {
      const prevVote = c.userVote
      if (prevVote === vote) {
        c.userVote = null
        if (vote === 'up') c.upvotes = Math.max((c.upvotes || 0) - 1, 0)
        else c.downvotes = Math.max((c.downvotes || 0) - 1, 0)
      } else {
        if (prevVote === 'up') c.upvotes = Math.max((c.upvotes || 0) - 1, 0)
        if (prevVote === 'down') c.downvotes = Math.max((c.downvotes || 0) - 1, 0)
        c.userVote = vote
        if (vote === 'up') c.upvotes = (c.upvotes || 0) + 1
        else c.downvotes = (c.downvotes || 0) + 1
      }
      return
    }
    if (c.replies?.length) applyVoteOptimistic(c.replies, commentId, vote)
  }
}

function applyVoteResult(comments: CommentType[], commentId: string, result: { upvotes: number; downvotes: number; userVote: string | null }) {
  for (const c of comments) {
    if (c.id === commentId) {
      c.upvotes = result.upvotes
      c.downvotes = result.downvotes
      c.userVote = result.userVote as 'up' | 'down' | null
      return
    }
    if (c.replies?.length) applyVoteResult(c.replies, commentId, result)
  }
}

/** Convert newlines to paragraphs for basic Markdown-like rendering */
function formatContent(content: string): string {
  if (!content) return ''
  return content
    .split('\n\n')
    .map(p => `<p>${p.replace(/\n/g, '<br/>')}</p>`)
    .join('')
}
