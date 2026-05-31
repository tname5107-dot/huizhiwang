import { useState, useEffect } from 'react'
import DOMPurify from 'dompurify'
import { useParams, useNavigate } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Textarea } from '@/components/ui/textarea'
import { COMMUNITY_TABS, COLLABORATION_TABS, STATUS_LABELS, STATUS_COLORS, type ContentStatus } from '@/types'
import { useCommunityStore } from '@/store/knowledgeStore'
import { useAuthStore } from '@/store/authStore'
import { Heart, MessageCircle, Eye, ArrowLeft, Clock, Send, Lightbulb, Share2, HelpCircle, GraduationCap, Users, BookOpen, Handshake, Star, Edit3, Trash2 } from 'lucide-react'
import { ReportButton } from '@/components/content/ReportButton'
import { AppealButton } from '@/components/content/AppealButton'
import { EditContentDialog } from '@/components/content/EditContentDialog'
import { ErrorRetry } from '@/components/common'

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
  const [answer, setAnswer] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [liked, setLiked] = useState(false)
  const [likesCount, setLikesCount] = useState(0)
  const [likeLoading, setLikeLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [retryKey, setRetryKey] = useState(0)
  const [editOpen, setEditOpen] = useState(false)

  useEffect(() => {
    setLoading(true)
    setError(null)
    fetch(`/api/community/${id}`)
      .then(r => r.json())
      .then(data => { setCurrentPost(data); setLikesCount(data.likesCount) })
      .catch(err => { console.error('CommunityDetailPage fetch error:', err); setError('加载失败，请稍后重试') })
      .finally(() => setLoading(false))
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

  return (
    <div className="max-w-3xl mx-auto">
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
        返回社区
      </button>

      <article>
        <div className="flex items-center gap-2 mb-4">
          <Badge variant="secondary" className="text-xs font-normal bg-primary/8 text-primary gap-1">
            {(() => { const Icon = TYPE_ICONS[currentPost.type]; return Icon ? <Icon className="w-3 h-3" /> : null })()}
            {TYPE_LABELS[currentPost.type] || currentPost.type}
          </Badge>
          {currentPost.featured && (
            <Badge className="text-xs font-normal gap-1 bg-amber-500/15 text-amber-600 border-amber-500/20">
              <Star className="w-3 h-3" />
              精华
            </Badge>
          )}
        </div>

        <h1 className="text-3xl font-bold mb-4 leading-tight font-[family-name:var(--font-heading)]">
          {currentPost.title}
          {user?.id === currentPost.author.id && currentPost.status && currentPost.status !== 'published' && (
            <Badge className={`ml-3 align-middle text-xs font-normal border ${STATUS_COLORS[currentPost.status] || ''}`}>
              {STATUS_LABELS[currentPost.status] || currentPost.status}
            </Badge>
          )}
        </h1>

        <div className="flex items-center gap-3 text-sm text-muted-foreground mb-8 pb-8 border-b">
          <Avatar className="h-8 w-8 ring-2 ring-primary/10">
            <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">{currentPost.author.username.slice(0, 2)}</AvatarFallback>
          </Avatar>
          <div>
            <p className="text-foreground font-medium text-sm">{currentPost.author.username}</p>
            <div className="flex items-center gap-2 text-xs">
              <Clock className="w-3 h-3" />
              <span>{new Date(currentPost.createdAt).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
              <span className="text-border">·</span>
              <Eye className="w-3 h-3" />
              <span>{currentPost.viewsCount} 浏览</span>
            </div>
          </div>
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
              <Button variant="outline" size="sm" className="gap-2 text-red-600 border-red-300 hover:bg-red-50" onClick={async () => {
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
            <MessageCircle className="w-4 h-4" />{currentPost.commentsCount} 回复
          </Button>
          <ReportButton contentId={currentPost.id} />
          {user?.id === currentPost.author.id && currentPost.status && (currentPost.status === 'rejected' || currentPost.status === 'withdrawn') && (
            <AppealButton contentId={currentPost.id} />
          )}
        </div>

        {/* Answers for questions */}
        {currentPost.type === 'question' && (
          <section>
            <h2 className="text-xl font-semibold mb-6 font-[family-name:var(--font-heading)] flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-primary" />
              回答 ({currentPost.answers?.length || 0})
            </h2>

            {user ? (
              <div className="flex gap-3 mb-8">
                <Avatar className="h-9 w-9 shrink-0 ring-2 ring-primary/10">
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
              <Card className="mb-8 bg-secondary/20 border-0 shadow-sm">
                <CardContent className="py-6 text-center">
                  <p className="text-sm text-muted-foreground mb-3">登录后即可回答</p>
                  <Button size="sm" variant="outline" onClick={() => navigate('/login')}>去登录</Button>
                </CardContent>
              </Card>
            )}

            <div className="space-y-4">
              {currentPost.answers?.map((ans, i) => (
                <div key={ans.id} className="flex gap-3 p-4 rounded-xl bg-secondary/20 border-0 animate-fade-in-up" style={{ animationDelay: `${i * 60}ms` }}>
                  <Avatar className="h-8 w-8 shrink-0">
                    <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">{ans.author.username.slice(0, 2)}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="text-sm font-medium">{ans.author.username}</span>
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
