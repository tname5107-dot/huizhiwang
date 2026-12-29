import { useState, useEffect } from 'react'
import DOMPurify from 'dompurify'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { NEWS_CATEGORIES, STATUS_LABELS, STATUS_COLORS, CATEGORY_COLORS, type NewsItem, type Comment } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { Heart, Bookmark, MessageCircle, ArrowLeft, Clock, User, Share2, Star, ExternalLink, Eye, Edit3, Trash2 } from 'lucide-react'
import { ReportButton } from '@/components/content/ReportButton'
import { AppealButton } from '@/components/content/AppealButton'
import { CommentCard } from '@/components/common/CommentCard'
import { EditContentDialog } from '@/components/content/EditContentDialog'
import { ErrorRetry } from '@/components/common'

export function NewsDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const [item, setItem] = useState<NewsItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [comments, setComments] = useState<Comment[]>([])
  const [newComment, setNewComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [liked, setLiked] = useState(false)
  const [bookmarked, setBookmarked] = useState(false)
  const [likesCount, setLikesCount] = useState(0)
  const [bookmarksCount, setBookmarksCount] = useState(0)
  const [likeLoading, setLikeLoading] = useState(false)
  const [bookmarkLoading, setBookmarkLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [retryKey, setRetryKey] = useState(0)
  const [editOpen, setEditOpen] = useState(false)

  useEffect(() => {
    setLoading(true)
    setError(null)
    Promise.all([
      fetch(`/api/news/${id}`).then(r => r.json()),
      fetch(`/api/news/${id}/comments`).then(r => r.json()),
    ]).then(([newsItem, newsComments]) => {
      setItem(newsItem)
      setLikesCount(newsItem.likesCount)
      setBookmarksCount(newsItem.bookmarksCount)
      setComments(newsComments)
    }).catch(err => {
      console.error('NewsDetailPage fetch error:', err)
      setError('加载失败，请稍后重试')
    }).finally(() => {
      setLoading(false)
    })
  }, [id, retryKey])

  // Check if user already liked/bookmarked this content
  useEffect(() => {
    if (!user || loading || !item) return
    Promise.all([
      fetch(`/api/likes?content_id=${id}`).then(r => r.json()),
      fetch(`/api/bookmarks?content_id=${id}`).then(r => r.json()),
    ]).then(([likes, bookmarks]) => {
      setLiked(likes.length > 0)
      setBookmarked(bookmarks.length > 0)
    }).catch(() => {})
  }, [user, loading, item, id])

  if (error && !item && !loading) {
    return (
      <div className="max-w-3xl mx-auto py-16">
        <ErrorRetry message={error} onRetry={() => setRetryKey(k => k + 1)} />
      </div>
    )
  }

  if (loading || !item) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="animate-spin h-8 w-8 border-[3px] border-primary border-t-transparent rounded-full" />
      </div>
    )
  }

  const handleLike = () => {
    if (likeLoading) return
    const wasLiked = liked
    setLiked(!wasLiked)
    setLikesCount(c => wasLiked ? c - 1 : c + 1)
    setLikeLoading(true)
    fetch(`/api/news/${id}/like`, { method: 'POST' }).catch(() => {
      setLiked(wasLiked)
      setLikesCount(c => wasLiked ? c + 1 : c - 1)
    }).finally(() => setLikeLoading(false))
  }

  const handleBookmark = () => {
    if (bookmarkLoading) return
    const wasBookmarked = bookmarked
    setBookmarked(!wasBookmarked)
    setBookmarksCount(c => wasBookmarked ? c - 1 : c + 1)
    setBookmarkLoading(true)
    fetch(`/api/news/${id}/bookmark`, { method: 'POST' }).catch(() => {
      setBookmarked(wasBookmarked)
      setBookmarksCount(c => wasBookmarked ? c + 1 : c - 1)
    }).finally(() => setBookmarkLoading(false))
  }

  const submitComment = async (body: string, parentId?: string) => {
    if (!user) return
    setSubmitting(true)
    try {
      const res = await fetch(`/api/news/${id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: body, parentId }),
      })
      const comment = await res.json()
      if (parentId) {
        setComments(prev => addReply(prev, parentId, comment))
      } else {
        setComments(prev => [...prev, comment])
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleComment = async () => {
    if (!newComment.trim()) return
    await submitComment(newComment)
    setNewComment('')
  }

  const handleReply = async (parentId: string, body: string) => {
    await submitComment(body, parentId)
  }

  const handleVote = async (commentId: string, vote: 'up' | 'down') => {
    const prevComments = JSON.parse(JSON.stringify(comments))
    applyVoteOptimistic(comments, commentId, vote)
    setComments([...comments])

    try {
      const res = await fetch(`/api/news/${id}/comments/${commentId}/vote`, {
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

  const catIcon = NEWS_CATEGORIES.find(c => c.value === item.category)

  return (
    <div className="max-w-3xl mx-auto">
      <button
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 group"
      >
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
        返回资讯
      </button>

      <article>
        <div className="flex items-center gap-2 mb-4">
          <Badge variant="secondary" className={`text-xs font-normal border ${CATEGORY_COLORS[item.category] || 'bg-primary/8 text-primary'}`}>
            {catIcon?.label} · {item.source}
          </Badge>
          {item.featured && (
            <Badge className="text-xs font-normal gap-1 bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/25">
              <Star className="w-3 h-3" />
              精华
            </Badge>
          )}
        </div>

        <h1 className="text-3xl md:text-4xl font-bold mb-4 leading-tight font-heading">
          {item.title}
          {user?.id === item.author.id && item.status && item.status !== 'published' && (
            <Badge className={`ml-3 align-middle text-xs font-normal border ${STATUS_COLORS[item.status] || ''}`}>
              {STATUS_LABELS[item.status] || item.status}
            </Badge>
          )}
        </h1>

        {/* Meta */}
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-8 pb-8 border-b">
          <Link to={`/users/${item.author.id}`} className="flex items-center gap-2 hover:opacity-80 transition-opacity">
            <Avatar className="h-8 w-8 ring-2 ring-primary/10">
              <AvatarImage src={item.author.avatar} />
              <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">
                {item.author.username.slice(0, 2)}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-foreground font-medium text-sm hover:underline">{item.author.username}</p>
              <p className="text-xs">{item.author.bio}</p>
            </div>
          </Link>
          <Separator orientation="vertical" className="h-4 hidden sm:block" />
          <span className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            {new Date(item.createdAt).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })}
          </span>
          <Separator orientation="vertical" className="h-4 hidden sm:block" />
          <span className="flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5" />
            {item.viewsCount} 浏览
          </span>
          <Separator orientation="vertical" className="h-4 hidden sm:block" />
          <span className="flex items-center gap-1.5">
            <MessageCircle className="w-3.5 h-3.5" />
            {comments.length} 条评论
          </span>
        </div>

        {/* Source link */}
        {item.sourceUrl && (
          <Card className="mb-8 bg-secondary/30 ">
            <CardContent className="flex items-center gap-4 py-5">
              <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 text-primary shrink-0">
                <ExternalLink className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium">来源：{item.source}</p>
                <p className="text-sm text-muted-foreground truncate">{item.sourceUrl}</p>
              </div>
              <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="shrink-0">
                <Button variant="outline" size="sm" className="gap-1.5">
                  <ExternalLink className="w-3.5 h-3.5" />
                  查看原文
                </Button>
              </a>
            </CardContent>
          </Card>
        )}

        {/* Article content */}
        <div
          className="prose prose-neutral max-w-none mb-10 leading-relaxed
            prose-p:my-3 prose-headings:font-heading
            prose-h2:text-xl prose-h2:font-semibold prose-h2:mt-8 prose-h2:mb-4
            prose-img:rounded-xl prose-img:shadow-sm"
          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(item.content ?? '<p>暂无详细内容</p>') }}
        />

        {/* Tags */}
        <div className="flex flex-wrap gap-2 mb-8">
          {item.tags.map(tag => (
            <Badge key={tag} variant="outline" className="text-xs font-normal bg-secondary/30 border-0">
              #{tag}
            </Badge>
          ))}
        </div>

        {/* Action bar */}
        <div className="flex items-center gap-3 py-4 border-t border-b mb-10">
          <Button
            variant={liked ? 'default' : 'outline'}
            size="sm"
            onClick={handleLike}
            disabled={likeLoading}
            className="gap-2"
          >
            <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
            {likesCount} 赞
          </Button>
          <Button
            variant={bookmarked ? 'default' : 'outline'}
            size="sm"
            onClick={handleBookmark}
            disabled={bookmarkLoading}
            className="gap-2"
          >
            <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-current' : ''}`} />
            {bookmarksCount} 收藏
          </Button>
          <ReportButton contentId={item.id} />
          {(user?.id === item.author.id || user?.role === 'admin') && (
            <>
              <Button variant="outline" size="sm" className="gap-2" onClick={() => setEditOpen(true)}>
                <Edit3 className="w-4 h-4" />编辑
              </Button>
              <Button variant="outline" size="sm" className="gap-2 text-[#EF4444] border-[#EF4444]/30 hover:bg-[#EF4444]/10" onClick={async () => {
                if (!window.confirm('确定要永久删除该内容吗？此操作不可恢复。')) return
                const res = await fetch(`/api/contents/${item.id}`, { method: 'DELETE' })
                if (res.ok) { navigate('/news') }
                else { const d = await res.json().catch(() => ({})); alert(d.error || '删除失败') }
              }}>
                <Trash2 className="w-4 h-4" />删除
              </Button>
            </>
          )}
          {user?.id === item.author.id && item.status && (item.status === 'rejected' || item.status === 'withdrawn') && (
            <AppealButton contentId={item.id} onAppealed={() => setRetryKey(k => k + 1)} />
          )}
          <Button variant="outline" size="sm" className="gap-2 ml-auto">
            <Share2 className="w-4 h-4" />
            分享
          </Button>
        </div>

        {/* Comments section */}
        <section>
          <h2 className="text-xl font-semibold mb-6 font-heading flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-primary" />
            评论 ({totalCommentCount})
          </h2>

          {user ? (
            <div className="flex gap-3 mb-8">
              <Avatar className="h-9 w-9 shrink-0 ring-2 ring-primary/10">
                <AvatarImage src={user.avatar} />
                <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">
                  {user.username.slice(0, 2)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 space-y-2">
                <Textarea
                  placeholder="写下你的想法..."
                  value={newComment}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNewComment(e.target.value)}
                  rows={3}
                  className="bg-secondary/20 border-0 resize-none"
                />
                <div className="flex justify-end">
                  <Button size="sm" onClick={handleComment} disabled={!newComment.trim() || submitting} className="gap-1.5">
                    {submitting ? '发送中...' : '发表评论'}
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <Card className="mb-8 bg-secondary/20 ">
              <CardContent className="py-6 text-center">
                <User className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground mb-3">登录后参与讨论</p>
                <Button size="sm" variant="outline" onClick={() => navigate('/login')}>
                  去登录
                </Button>
              </CardContent>
            </Card>
          )}

          <div className="space-y-5">
            {comments.map(comment => (
              <CommentCard
                key={comment.id}
                comment={comment}
                currentUser={user ? { id: user.id, username: user.username, avatar: user.avatar } : null}
                onReply={handleReply}
                onVote={handleVote}
              />
            ))}
            {comments.length === 0 && (
              <p className="text-center text-muted-foreground py-12 text-sm">还没有评论，来发表第一条吧</p>
            )}
          </div>
        </section>
      </article>

      {item && (
        <EditContentDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          contentId={id!}
          contentType="news"
          initialData={{
            title: item.title,
            body: item.content,
            summary: item.summary,
            tags: item.tags,
            extra: { category: item.category },
          }}
          onSaved={() => setRetryKey(k => k + 1)}
        />
      )}
    </div>
  )
}

function countAll(comments: Comment[]): number {
  let count = 0
  for (const c of comments) {
    count++
    if (c.replies?.length) count += countAll(c.replies)
  }
  return count
}

function addReply(comments: Comment[], parentId: string, newReply: Comment): Comment[] {
  return comments.map(c => {
    if (c.id === parentId) return { ...c, replies: [...c.replies, newReply] }
    if (c.replies?.length) return { ...c, replies: addReply(c.replies, parentId, newReply) }
    return c
  })
}

function applyVoteOptimistic(comments: Comment[], commentId: string, vote: 'up' | 'down') {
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

function applyVoteResult(comments: Comment[], commentId: string, result: { upvotes: number; downvotes: number; userVote: string | null }) {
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
