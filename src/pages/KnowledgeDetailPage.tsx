import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import DOMPurify from 'dompurify'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { useKnowledgeStore } from '@/store/knowledgeStore'
import { useAuthStore } from '@/store/authStore'
import { EDUCATION_LEVELS, STATUS_LABELS, STATUS_COLORS, CATEGORY_COLORS, type Comment } from '@/types'
import { Heart, Bookmark, MessageCircle, Download, ArrowLeft, Clock, User, Share2, Star, Edit3, Trash2, AlertTriangle, ShieldAlert, EyeOff } from 'lucide-react'
import { ReportButton } from '@/components/content/ReportButton'
import { AppealButton } from '@/components/content/AppealButton'
import { CommentCard } from '@/components/common/CommentCard'
import { EditContentDialog } from '@/components/content/EditContentDialog'
import { FileViewer, ExtractedTextViewer } from '@/components/content/FileViewer'
import { ErrorRetry } from '@/components/common'

export function KnowledgeDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { currentItem, setCurrentItem } = useKnowledgeStore()
  const { user } = useAuthStore()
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
  const [summaryExpanded, setSummaryExpanded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [retryKey, setRetryKey] = useState(0)
  const [editOpen, setEditOpen] = useState(false)

  useEffect(() => {
    setLoading(true)
    setError(null)
    Promise.all([
      fetch(`/api/knowledge/${id}`).then(r => r.json()),
      fetch(`/api/knowledge/${id}/comments`).then(r => r.json()),
    ]).then(([item, itemComments]) => {
      setCurrentItem(item)
      setLikesCount(item.likesCount)
      setBookmarksCount(item.bookmarksCount)
      setComments(itemComments)
    }).catch(err => {
      console.error('KnowledgeDetailPage fetch error:', err)
      setError('加载失败，请稍后重试')
    }).finally(() => {
      setLoading(false)
    })
  }, [id, setCurrentItem, retryKey])

  // Check if user already liked/bookmarked this content
  useEffect(() => {
    if (!user || loading || !currentItem) return
    Promise.all([
      fetch(`/api/likes?content_id=${id}`).then(r => r.json()),
      fetch(`/api/bookmarks?content_id=${id}`).then(r => r.json()),
    ]).then(([likes, bookmarks]) => {
      setLiked(likes.length > 0)
      setBookmarked(bookmarks.length > 0)
    }).catch(() => {})
  }, [user, loading, currentItem, id])

  if (error && !currentItem && !loading) {
    return (
      <div className="max-w-3xl mx-auto py-16">
        <ErrorRetry message={error} onRetry={() => setRetryKey(k => k + 1)} />
      </div>
    )
  }

  if (loading || !currentItem) {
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
    fetch(`/api/knowledge/${id}/like`, { method: 'POST' }).catch(() => {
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
    fetch(`/api/knowledge/${id}/bookmark`, { method: 'POST' }).catch(() => {
      setBookmarked(wasBookmarked)
      setBookmarksCount(c => wasBookmarked ? c + 1 : c - 1)
    }).finally(() => setBookmarkLoading(false))
  }

  const submitComment = async (body: string, parentId?: string) => {
    if (!user) return
    setSubmitting(true)
    try {
      const res = await fetch(`/api/knowledge/${id}/comments`, {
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
    // Optimistic update
    const prevComments = JSON.parse(JSON.stringify(comments))
    applyVoteOptimistic(comments, commentId, vote)
    setComments([...comments])

    try {
      const res = await fetch(`/api/knowledge/${id}/comments/${commentId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vote }),
      })
      if (!res.ok) throw new Error('Vote failed')
      const result = await res.json()
      // Apply server-confirmed state
      applyVoteResult(comments, commentId, result)
      setComments([...comments])
    } catch {
      // Revert on error
      setComments(prevComments)
    }
  }

  const totalCommentCount = countAll(comments)

  return (
    <div className="max-w-3xl mx-auto">
      {/* Back navigation */}
      <button
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 group"
      >
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
        返回
      </button>

      {/* Article header */}
      <article>
        <div className="flex items-center gap-2 mb-4">
          <Badge variant="secondary" className={`text-xs font-normal border ${CATEGORY_COLORS[currentItem.educationLevel] || 'bg-primary/8 text-primary'}`}>
            {EDUCATION_LEVELS.find(l => l.value === currentItem.educationLevel)?.label} · {currentItem.subject}
          </Badge>
          {currentItem.featured && (
            <Badge className="text-xs font-normal gap-1 bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/25">
              <Star className="w-3 h-3" />
              精华
            </Badge>
          )}
          {currentItem.type === 'file' && (
            <Badge variant="outline" className="text-xs font-normal gap-1">
              <Download className="w-3 h-3" />
              文件
            </Badge>
          )}
        </div>

        <h1 className="text-3xl md:text-4xl font-bold mb-4 leading-tight font-heading">
          {currentItem.title}
          {user?.id === currentItem.author.id && currentItem.status && currentItem.status !== 'published' && (
            <Badge className={`ml-3 align-middle text-xs font-normal border ${STATUS_COLORS[currentItem.status] || ''}`}>
              {STATUS_LABELS[currentItem.status] || currentItem.status}
            </Badge>
          )}
        </h1>

        {/* Hidden/appealing content warning banner — shown to author/admin */}
        {(currentItem.status === 'hidden' || currentItem.status === 'appealing') && (user?.id === currentItem.author.id || user?.role === 'admin') && (
          <div className={`mb-6 p-5 rounded-xl border-2 ${currentItem.status === 'appealing' ? 'border-[#00E5FF]/40 bg-[#00E5FF]/5' : 'border-[#F59E0B]/40 bg-[#F59E0B]/5'}`}>
            <div className="flex items-start gap-3">
              <div className="shrink-0 mt-0.5">
                {currentItem.status === 'appealing' ? (
                  <ShieldAlert className="w-5 h-5 text-[#00E5FF]" />
                ) : (
                  <EyeOff className="w-5 h-5 text-[#F59E0B]" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className={`font-semibold mb-2 flex items-center gap-2 ${currentItem.status === 'appealing' ? 'text-[#00E5FF]' : 'text-[#92400E]'}`}>
                  {currentItem.status === 'appealing' ? '申诉处理中' : '内容已被系统隐藏'}
                </h3>
                <div className="text-sm space-y-2">
                  {currentItem.reviewLogs && currentItem.reviewLogs.length > 0 ? (
                    <>
                      {currentItem.reviewLogs.filter((log: { action: string }) => log.action === 'auto_hide' || log.action === 'appeal').map((log: { reason: string; createdAt: string }, i: number) => (
                        <p key={i} className={currentItem.status === 'appealing' ? 'text-[#E2E8F0]' : 'text-[#78716C]'}>
                          <span className="font-medium">{log.action === 'appeal' ? '申诉理由：' : '原因：'}</span>{log.reason}
                        </p>
                      ))}
                      {currentItem.reviewLogs.filter((log: { action: string }) => log.action === 'auto_hide' || log.action === 'appeal').length === 0 && (
                        <p className={currentItem.status === 'appealing' ? 'text-[#E2E8F0]' : 'text-[#78716C]'}>
                          <span className="font-medium">原因：</span>
                          {currentItem.reviewLogs[0]?.reason || '命中违禁词或禁止规则'}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className={currentItem.status === 'appealing' ? 'text-[#E2E8F0]' : 'text-[#78716C]'}>
                      {currentItem.status === 'appealing' ? '您的申诉已提交，管理员正在审核中。' : '内容命中违禁词或禁止规则，当前仅您和管理员可见。'}
                    </p>
                  )}
                  <p className={currentItem.status === 'appealing' ? 'text-[#E2E8F0]' : 'text-[#78716C]'}>
                    {currentItem.status === 'appealing' ? '请耐心等待管理员审核，审核结果将通过通知告知您。' : '请编辑内容修改或删除违规部分后保存，系统会重新审核。如有疑议，可联系管理员申诉。'}
                  </p>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <Button size="sm" variant="outline" className="gap-1.5 border-[#F59E0B]/30 text-[#B45309] hover:bg-[#F59E0B]/10"
                    onClick={() => setEditOpen(true)}>
                    <Edit3 className="w-3.5 h-3.5" />编辑修改
                  </Button>
                  {currentItem.status === 'hidden' && (
                    <AppealButton contentId={id!} onAppealed={() => setRetryKey(k => k + 1)} />
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Meta */}
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-8 pb-8 border-b">
          <Link to={`/users/${currentItem.author.id}`} className="flex items-center gap-2 hover:opacity-80 transition-opacity">
            <Avatar className="h-8 w-8 ring-2 ring-primary/10">
              <AvatarImage src={currentItem.author.avatar} />
              <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">
                {currentItem.author.username.slice(0, 2)}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-foreground font-medium text-sm hover:underline">{currentItem.author.username}</p>
              <p className="text-xs">{currentItem.author.bio}</p>
            </div>
          </Link>
          <Separator orientation="vertical" className="h-4 hidden sm:block" />
          <span className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            {new Date(currentItem.createdAt).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })}
          </span>
          <Separator orientation="vertical" className="h-4 hidden sm:block" />
          <span className="flex items-center gap-1.5">
            <MessageCircle className="w-3.5 h-3.5" />
            {comments.length} 条评论
          </span>
        </div>

        {/* Summary / Abstract — collapsible, preserves original formatting */}
        {currentItem.summary && (
          <div className="mb-8">
            <button
              onClick={() => setSummaryExpanded(!summaryExpanded)}
              className="w-full flex items-center justify-between p-4 rounded-lg text-left transition-all duration-300 hover:brightness-105"
              style={{
                background: 'linear-gradient(135deg, rgba(251,191,36,0.08), rgba(245,158,11,0.04))',
                borderLeft: '3px solid rgba(245,158,11,0.5)',
              }}
            >
              <span className="text-xs font-bold tracking-[0.2em] uppercase" style={{ color: '#b45309' }}>
                📄 摘要 Abstract
              </span>
              <span className="text-xs transition-transform duration-300" style={{ color: '#b45309', transform: summaryExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                ▼
              </span>
            </button>
            {summaryExpanded && (
              <div className="px-5 pb-5 rounded-b-lg" style={{
                background: 'linear-gradient(135deg, rgba(251,191,36,0.04), rgba(245,158,11,0.01))',
                borderLeft: '3px solid rgba(245,158,11,0.5)',
              }}>
                <p className="text-sm leading-relaxed whitespace-pre-wrap indent-[2em]" style={{ color: '#78716c' }}>
                  {currentItem.summary}
                </p>
              </div>
            )}
          </div>
        )}

        {/* File viewer */}
        {currentItem.type === 'file' && currentItem.fileUrl && (
          <div className="mb-8">
            <FileViewer
              fileUrl={currentItem.fileUrl}
              fileName={currentItem.fileName || '文件'}
              fileType={currentItem.fileType || 'application/pdf'}
              knowledgeId={id}
            />
          </div>
        )}

        {/* Extracted text for Office docs */}
        {currentItem.extractedText && currentItem.fileType && !currentItem.fileType.startsWith('image/') && (
          <ExtractedTextViewer
            text={currentItem.extractedText}
            fileName={currentItem.fileName || '文件'}
          />
        )}

        {/* Article content */}
        <div
          className="prose prose-neutral max-w-none mb-10 leading-relaxed
            prose-p:my-3 prose-headings:font-heading
            prose-h2:text-xl prose-h2:font-semibold prose-h2:mt-8 prose-h2:mb-4
            prose-img:rounded-xl prose-img:shadow-sm"
          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(currentItem.content ?? '<p>暂无详细内容</p>') }}
        />

        {/* Tags */}
        <div className="flex flex-wrap gap-2 mb-8">
          {currentItem.tags.map(tag => (
            <Badge key={tag} variant="outline" className="text-xs font-normal bg-secondary/30 border-0">
              #{tag}
            </Badge>
          ))}
        </div>

        {/* Purchase link */}
        {currentItem.purchaseLink && (
          <div className="mb-6">
            <a
              href={currentItem.purchaseLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-medium transition-all duration-300 hover:brightness-110 hover:shadow-lg"
              style={{
                background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                color: '#fff',
                boxShadow: '0 2px 12px rgba(245,158,11,0.25)',
              }}
            >
              <span className="text-base">🛒</span>
              购买此书 / 查看来源
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </a>
          </div>
        )}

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
          {(user?.id === currentItem.author.id || user?.role === 'admin') && (
            <>
              <Button variant="outline" size="sm" className="gap-2" onClick={() => setEditOpen(true)}>
                <Edit3 className="w-4 h-4" />编辑
              </Button>
              <Button variant="outline" size="sm" className="gap-2 text-[#EF4444] border-[#EF4444]/30 hover:bg-[#EF4444]/10" onClick={async () => {
                if (!window.confirm('确定要永久删除该内容吗？此操作不可恢复。')) return
                const res = await fetch(`/api/contents/${id}`, { method: 'DELETE' })
                if (res.ok) { navigate('/zhizhiwu') }
                else { const d = await res.json().catch(() => ({})); alert(d.error || '删除失败') }
              }}>
                <Trash2 className="w-4 h-4" />删除
              </Button>
            </>
          )}
          <ReportButton contentId={id!} />
          {user?.id === currentItem.author.id && currentItem.status && (currentItem.status === 'rejected' || currentItem.status === 'withdrawn' || currentItem.status === 'hidden') && (
            <AppealButton contentId={id!} onAppealed={() => setRetryKey(k => k + 1)} />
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
                  placeholder="写下你的想法，参与讨论..."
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

      {currentItem && (
        <EditContentDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          contentId={id!}
          contentType="knowledge"
          initialData={{
            title: currentItem.title,
            body: currentItem.content,
            summary: currentItem.summary,
            tags: currentItem.tags,
            extra: { educationLevel: currentItem.educationLevel, subject: currentItem.subject, purchaseLink: currentItem.purchaseLink || '' },
          }}
          contentStatus={currentItem.status}
          reviewLogs={currentItem.reviewLogs}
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
    if (c.id === parentId) {
      return { ...c, replies: [...c.replies, newReply] }
    }
    if (c.replies?.length) {
      return { ...c, replies: addReply(c.replies, parentId, newReply) }
    }
    return c
  })
}

function applyVoteOptimistic(comments: Comment[], commentId: string, vote: 'up' | 'down') {
  for (const c of comments) {
    if (c.id === commentId) {
      const prevVote = c.userVote
      if (prevVote === vote) {
        // Remove vote
        c.userVote = null
        if (vote === 'up') c.upvotes = Math.max((c.upvotes || 0) - 1, 0)
        else c.downvotes = Math.max((c.downvotes || 0) - 1, 0)
      } else {
        // Switch or add vote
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
