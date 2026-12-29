import { useState, useEffect } from 'react'
import DOMPurify from 'dompurify'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Textarea } from '@/components/ui/textarea'
import { COMMUNITY_TABS, COLLABORATION_TABS, STATUS_LABELS, STATUS_COLORS, CATEGORY_COLORS, type Comment } from '@/types'
import { useCommunityStore } from '@/store/communityStore'
import { useAuthStore } from '@/store/authStore'
import { Heart, MessageCircle, Eye, ArrowLeft, Clock, Send, Lightbulb, Share2, HelpCircle, GraduationCap, Users, BookOpen, Handshake, Star, Edit3, Trash2 } from 'lucide-react'
import { ReportButton } from '@/components/content/ReportButton'
import { AppealButton } from '@/components/content/AppealButton'
import { EditContentDialog } from '@/components/content/EditContentDialog'
import { ErrorRetry, CommentCard } from '@/components/common'

const TYPE_ICONS: Record<string, typeof Lightbulb> = {
  experience: Lightbulb, knowledge: Share2, question: HelpCircle,
  find_teacher: GraduationCap, find_student: Users,
  find_classmate: BookOpen, find_partner: Handshake,
}

const TYPE_LABELS: Record<string, string> = {
  ...Object.fromEntries(COMMUNITY_TABS.map(t => [t.value, t.label])),
  ...Object.fromEntries(COLLABORATION_TABS.map(t => [t.value, t.label])),
}

export function CommunityDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { currentPost, setCurrentPost } = useCommunityStore()
  const { user } = useAuthStore()
  const [loading, setLoading] = useState(true)
  const [comments, setComments] = useState<Comment[]>([])
  const [newComment, setNewComment] = useState('')
  const [answer, setAnswer] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [commentSubmitting, setCommentSubmitting] = useState(false)
  const [liked, setLiked] = useState(false)
  const [likesCount, setLikesCount] = useState(0)
  const [likeLoading, setLikeLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [retryKey, setRetryKey] = useState(0)
  const [editOpen, setEditOpen] = useState(false)

  useEffect(() => {
    setLoading(true)
    setError(null)
    Promise.all([
      fetch(`/api/community/${id}`).then(r => r.json()),
      fetch(`/api/community/${id}/comments`).then(r => r.json()),
    ]).then(([data, itemComments]) => {
      setCurrentPost(data)
      setLikesCount(data.likesCount)
      setComments(itemComments)
    }).catch(err => {
      console.error('CommunityDetailPage fetch error:', err)
      setError('加载失败，请稍后重试')
    }).finally(() => setLoading(false))
  }, [id, setCurrentPost, retryKey])

  // Check if user already liked this content
  useEffect(() => {
    if (!user || loading || !currentPost) return
    fetch(`/api/likes?content_id=${id}`).then(r => r.json())
      .then(likes => setLiked(likes.length > 0))
      .catch(() => {})
  }, [user, loading, currentPost, id])

  if (error && !currentPost && !loading) {
    return (
      <div className="max-w-3xl mx-auto py-16">
        <ErrorRetry message={error} onRetry={() => setRetryKey(k => k + 1)} />
      </div>
    )
  }

  if (loading || !currentPost) {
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
    fetch(`/api/community/${id}/like`, { method: 'POST' }).catch(() => {
      setLiked(wasLiked)
      setLikesCount(c => wasLiked ? c + 1 : c - 1)
    }).finally(() => setLikeLoading(false))
  }

  const handleAnswer = async () => {
    if (!answer.trim() || !user) return
    setSubmitting(true)
    await fetch(`/api/community/${id}/answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: answer }),
    })
    const res = await fetch(`/api/community/${id}`)
    const updated = await res.json()
    setCurrentPost(updated)
    setAnswer('')
    setSubmitting(false)
  }

  const submitComment = async (body: string, parentId?: string) => {
    if (!user) return
    setCommentSubmitting(true)
    try {
      const res = await fetch(`/api/community/${id}/comments`, {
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
      setCommentSubmitting(false)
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
      const res = await fetch(`/api/community/${id}/comments/${commentId}/vote`, {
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

  return (
    <div className="max-w-3xl mx-auto">
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
        返回社区
      </button>

      <article>
        <div className="flex items-center gap-2 mb-4">
          <Badge variant="secondary" className={`text-xs font-normal gap-1 border ${CATEGORY_COLORS[currentPost.type] || 'bg-primary/8 text-primary'}`}>
            {(() => { const Icon = TYPE_ICONS[currentPost.type]; return Icon ? <Icon className="w-3 h-3" /> : null })()}
            {TYPE_LABELS[currentPost.type] || currentPost.type}
          </Badge>
          {currentPost.featured && (
            <Badge className="text-xs font-normal gap-1 bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/25">
              <Star className="w-3 h-3" />
              精华
            </Badge>
          )}
        </div>

        <h1 className="text-3xl font-bold mb-4 leading-tight font-heading">
          {currentPost.title}
          {user?.id === currentPost.author.id && currentPost.status && currentPost.status !== 'published' && (
            <Badge className={`ml-3 align-middle text-xs font-normal border ${STATUS_COLORS[currentPost.status] || ''}`}>
              {STATUS_LABELS[currentPost.status] || currentPost.status}
            </Badge>
          )}
        </h1>

        <div className="flex items-center gap-3 text-sm text-muted-foreground mb-8 pb-8 border-b">
          <Link to={`/users/${currentPost.author.id}`} className="flex items-center gap-3 hover:opacity-80 transition-opacity">
            <Avatar className="h-8 w-8 ring-2 ring-primary/10">
              <AvatarImage src={currentPost.author.avatar} />
              <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">{currentPost.author.username.slice(0, 2)}</AvatarFallback>
            </Avatar>
            <div>
              <p className="text-foreground font-medium text-sm hover:underline">{currentPost.author.username}</p>
              <div className="flex items-center gap-2 text-xs">
                <Clock className="w-3 h-3" />
                <span>{new Date(currentPost.createdAt).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                <span className="text-border">·</span>
                <Eye className="w-3 h-3" />
                <span>{currentPost.viewsCount} 浏览</span>
              </div>
            </div>
          </Link>
        </div>

        <div className="prose prose-neutral max-w-none mb-8 leading-relaxed" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(currentPost.content) }} />

        <div className="flex flex-wrap gap-2 mb-6">
          {currentPost.tags.map(tag => (
            <Badge key={tag} variant="outline" className="text-xs font-normal bg-secondary/30 border-0">#{tag}</Badge>
          ))}
        </div>

        <div className="flex items-center gap-3 py-4 border-t border-b mb-10">
          {(user?.id === currentPost.author.id || user?.role === 'admin') && (
            <>
              <Button variant="outline" size="sm" className="gap-2" onClick={() => setEditOpen(true)}>
                <Edit3 className="w-4 h-4" />编辑
              </Button>
              <Button variant="outline" size="sm" className="gap-2 text-[#EF4444] border-[#EF4444]/30 hover:bg-[#EF4444]/10" onClick={async () => {
                if (!window.confirm('确定要永久删除该内容吗？此操作不可恢复。')) return
                const res = await fetch(`/api/contents/${currentPost.id}`, { method: 'DELETE' })
                if (res.ok) { navigate('/community') }
                else { const d = await res.json().catch(() => ({})); alert(d.error || '删除失败') }
              }}>
                <Trash2 className="w-4 h-4" />删除
              </Button>
            </>
          )}
          <Button variant={liked ? 'default' : 'outline'} size="sm" onClick={handleLike} disabled={likeLoading} className="gap-2">
            <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />{likesCount} 赞
          </Button>
          <Button variant="outline" size="sm" className="gap-2">
            <MessageCircle className="w-4 h-4" />{(currentPost.commentsCount || 0) + comments.length} 评论
          </Button>
          <ReportButton contentId={currentPost.id} />
          {user?.id === currentPost.author.id && currentPost.status && (currentPost.status === 'rejected' || currentPost.status === 'withdrawn') && (
            <AppealButton contentId={currentPost.id} />
          )}
        </div>

        {/* Comments section */}
        <section className="mb-10">
          <h2 className="text-xl font-semibold mb-6 font-heading flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-primary" />
            评论 ({totalCommentCount})
          </h2>

          {user ? (
            <div className="flex gap-3 mb-8">
              <Avatar className="h-9 w-9 shrink-0 ring-2 ring-primary/10">
                <AvatarImage src={user.avatar} />
                <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">{user.username.slice(0, 2)}</AvatarFallback>
              </Avatar>
              <div className="flex-1 space-y-2">
                <Textarea placeholder="写下你的想法，参与讨论..." value={newComment} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNewComment(e.target.value)} rows={3} className="bg-secondary/20 border-0 resize-none" />
                <div className="flex justify-end">
                  <Button size="sm" onClick={handleComment} disabled={!newComment.trim() || commentSubmitting} className="gap-1.5">
                    <Send className="w-3.5 h-3.5" />{commentSubmitting ? '发送中...' : '发表评论'}
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <Card className="mb-8 bg-secondary/20 ">
              <CardContent className="py-6 text-center">
                <p className="text-sm text-muted-foreground mb-3">登录后参与讨论</p>
                <Button size="sm" variant="outline" onClick={() => navigate('/login')}>去登录</Button>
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
              <p className="text-center text-muted-foreground py-8 text-sm">还没有评论，来发表第一条吧</p>
            )}
          </div>
        </section>

        {/* Answers for questions */}
        {currentPost.type === 'question' && (
          <section>
            <h2 className="text-xl font-semibold mb-6 font-heading flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-primary" />
              回答 ({currentPost.answers?.length || 0})
            </h2>

            {user ? (
              <div className="flex gap-3 mb-8">
                <Avatar className="h-9 w-9 shrink-0 ring-2 ring-primary/10">
                  <AvatarImage src={user.avatar} />
                  <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">{user.username.slice(0, 2)}</AvatarFallback>
                </Avatar>
                <div className="flex-1 space-y-2">
                  <Textarea placeholder="写下你的回答..." value={answer} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setAnswer(e.target.value)} rows={3} className="bg-secondary/20 border-0 resize-none" />
                  <div className="flex justify-end">
                    <Button size="sm" onClick={handleAnswer} disabled={!answer.trim() || submitting} className="gap-1.5">
                      <Send className="w-3.5 h-3.5" />{submitting ? '发送中...' : '提交回答'}
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <Card className="mb-8 bg-secondary/20 ">
                <CardContent className="py-6 text-center">
                  <p className="text-sm text-muted-foreground mb-3">登录后即可回答</p>
                  <Button size="sm" variant="outline" onClick={() => navigate('/login')}>去登录</Button>
                </CardContent>
              </Card>
            )}

            <div className="space-y-4">
              {currentPost.answers?.map((ans, i) => (
                <div key={ans.id} className="flex gap-3 p-4 rounded-xl bg-secondary/20 border-0 animate-fade-in-up" style={{ animationDelay: `${i * 60}ms` }}>
                  <Link to={`/users/${ans.author.id}`} className="shrink-0" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={ans.author.avatar} />
                      <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">{ans.author.username.slice(0, 2)}</AvatarFallback>
                    </Avatar>
                  </Link>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <Link to={`/users/${ans.author.id}`} className="text-sm font-medium hover:underline" onClick={(e: React.MouseEvent) => e.stopPropagation()}>{ans.author.username}</Link>
                      <span className="text-xs text-muted-foreground">{new Date(ans.createdAt).toLocaleDateString('zh-CN')}</span>
                    </div>
                    <div className="text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(ans.content) }} />
                    <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                      <Heart className="w-3 h-3" />{ans.likesCount}
                    </div>
                  </div>
                </div>
              ))}
              {(!currentPost.answers || currentPost.answers.length === 0) && (
                <p className="text-center text-muted-foreground py-8 text-sm">暂无回答，来第一个回答吧</p>
              )}
            </div>
          </section>
        )}
      </article>

      {currentPost && (
        <EditContentDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          contentId={id!}
          contentType="community"
          initialData={{
            title: currentPost.title,
            body: currentPost.content,
            summary: '',
            tags: currentPost.tags,
            extra: { type: currentPost.type },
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
