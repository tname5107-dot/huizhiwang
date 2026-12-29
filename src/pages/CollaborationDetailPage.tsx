import { useState, useEffect, useCallback } from 'react'
import DOMPurify from 'dompurify'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { COLLABORATION_TABS, CATEGORY_COLORS } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { ReportButton } from '@/components/content/ReportButton'
import { AppealButton } from '@/components/content/AppealButton'
import { EditContentDialog } from '@/components/content/EditContentDialog'
import { ErrorRetry } from '@/components/common'
import { Handshake, Clock, CheckCircle, XCircle, Star, Send, CornerDownLeft, MessageCircle, Edit3, Trash2 } from 'lucide-react'

interface Application {
  id: string
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled'
  message: string
  createdAt: string
  applicant: { id: string; username: string; avatar: string; bio: string }
}

interface Review {
  rating: number
  review: string
  createdAt: string
  reviewer: { id: string; username: string; avatar: string }
}

interface Detail {
  id: string
  title: string
  type: string
  content: string
  tags: string[]
  author: { id: string; username: string; avatar: string; bio: string }
  likesCount: number
  commentsCount: number
  viewsCount: number
  hotness: number
  featured: boolean
  createdAt: string
  updatedAt: string
  extra: Record<string, string>
  status: string
  source: string
  body?: string
  applications: Application[]
  reviews: Review[]
}

export function CollaborationDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [detail, setDetail] = useState<Detail | null>(null)
  const [loading, setLoading] = useState(true)
  const [applyMsg, setApplyMsg] = useState('')
  const [applying, setApplying] = useState(false)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewText, setReviewText] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)
  const [error, setError] = useState('')
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [editOpen, setEditOpen] = useState(false)

  const fetchDetail = useCallback(() => {
    if (!id) return
    setLoading(true)
    setFetchError(null)
    fetch(`/api/collaboration/${id}`)
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(data => { setDetail(data); setLoading(false) })
      .catch(() => { setFetchError('加载失败，请稍后重试'); setLoading(false) })
  }, [id])

  useEffect(() => { fetchDetail() }, [fetchDetail])

  const handleApply = async () => {
    setApplying(true)
    setError('')
    const res = await fetch(`/api/collaboration/${id}/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: applyMsg }),
    })
    if (res.status === 401) { navigate('/login'); return }
    if (res.ok) {
      fetchDetail()
      setApplyMsg('')
    } else {
      const data = await res.json()
      setError(data.error)
    }
    setApplying(false)
  }

  const handleAppAction = async (appId: string, action: string) => {
    setActionLoading(appId)
    setError('')
    const res = await fetch(`/api/collaboration/applications/${appId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    if (res.status === 401) { navigate('/login'); return }
    if (res.ok) {
      fetchDetail()
    } else {
      const data = await res.json()
      setError(data.error || '操作失败，请稍后重试')
    }
    setActionLoading(null)
  }

  const handleComplete = async () => {
    setActionLoading('complete')
    const res = await fetch(`/api/collaboration/${id}/complete`, { method: 'POST' })
    if (res.status === 401) { navigate('/login'); return }
    if (res.ok) fetchDetail()
    else { const data = await res.json().catch(() => ({})); setError(data.error || '操作失败') }
    setActionLoading(null)
  }

  const handleRelease = async () => {
    setActionLoading('release')
    const res = await fetch(`/api/collaboration/${id}/release`, { method: 'POST' })
    if (res.status === 401) { navigate('/login'); return }
    if (res.ok) fetchDetail()
    else { const data = await res.json().catch(() => ({})); setError(data.error || '操作失败') }
    setActionLoading(null)
  }

  const handleReview = async () => {
    setSubmittingReview(true)
    setError('')
    const res = await fetch(`/api/collaboration/${id}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating: reviewRating, review: reviewText }),
    })
    if (res.status === 401) { navigate('/login'); return }
    if (res.ok) {
      fetchDetail()
      setReviewText('')
    } else {
      const data = await res.json()
      setError(data.error)
    }
    setSubmittingReview(false)
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-2/3" />
          <div className="h-4 bg-muted rounded w-full" />
          <div className="h-48 bg-muted rounded" />
        </div>
      </div>
    )
  }

  if (fetchError) {
    return (
      <div className="max-w-3xl mx-auto">
        <ErrorRetry message={fetchError} onRetry={fetchDetail} />
      </div>
    )
  }

  if (!detail) {
    return (
      <div className="text-center py-24">
        <Handshake className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
        <p className="text-muted-foreground">协作需求不存在</p>
      </div>
    )
  }

  const isAuthor = user?.id === detail.author.id
  const claimedBy = detail.extra?.claimedBy
  const isClaimant = user?.id === claimedBy
  const isParticipant = isAuthor || isClaimant
  const typeLabel = COLLABORATION_TABS.find(t => t.value === detail.extra?.type)?.label

  const pendingApps = detail.applications?.filter(a => a.status === 'pending') || []
  const acceptedApp = detail.applications?.find(a => a.status === 'accepted')

  const hasReviewed = detail.reviews?.some(r => r.reviewer.id === user?.id)

  return (
    <div className="max-w-3xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-3">
          <Badge variant="secondary" className={`text-xs font-normal gap-1 border ${CATEGORY_COLORS[detail.type] || 'bg-primary/8 text-primary'}`}>
            <Handshake className="w-3 h-3" />
            {typeLabel}
          </Badge>
          <Badge className={`text-xs font-normal border ${
            detail.status === 'published' ? 'bg-[#00FF88]/[0.12] text-[#00FF88] border-[#00FF88]/25' :
            detail.status === 'claimed' ? 'bg-[#00E5FF]/[0.12] text-[#00E5FF] border-[#00E5FF]/25' :
            detail.status === 'completed' ? 'bg-[#64748B]/10 text-[#64748B] border-[#64748B]/25' :
            'bg-yellow-500/15 text-yellow-600 border-yellow-500/20'
          }`}>
            {detail.status === 'published' ? '待承接' :
             detail.status === 'claimed' ? '已承接' :
             detail.status === 'completed' ? '已完成' : detail.status}
          </Badge>
        </div>
        <h1 className="text-2xl font-bold font-heading">{detail.title}</h1>
        <div className="flex items-center gap-2 mt-3 text-sm text-muted-foreground">
          <Link to={`/users/${detail.author.id}`} className="flex items-center gap-2 hover:opacity-80 transition-opacity" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
            <Avatar className="h-6 w-6">
              <AvatarImage src={detail.author.avatar} />
              <AvatarFallback className="text-xs bg-secondary text-secondary-foreground">{detail.author.username.slice(0, 2)}</AvatarFallback>
            </Avatar>
            <span className="hover:underline">{detail.author.username}</span>
          </Link>
          <span>·</span>
          <span>{new Date(detail.createdAt).toLocaleDateString('zh-CN')}</span>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="mb-4 p-3 bg-destructive/10 text-destructive text-sm rounded-lg">{error}</div>
      )}

      {/* Body */}
      <Card className="mb-6">
        <CardContent className="p-6">
          <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(detail.content || '<p>暂无详细描述</p>') }} />
          {detail.tags?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-4">
              {detail.tags.map(tag => (
                <Badge key={tag} variant="secondary" className="text-xs font-normal bg-secondary/50">{tag}</Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Claimed by info */}
      {claimedBy && acceptedApp && (
        <Card className="mb-6 bg-primary/3">
          <CardContent className="p-4 flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-primary" />
            <span className="text-sm">已由 <span className="font-medium">{acceptedApp.applicant.username}</span> 承接</span>
          </CardContent>
        </Card>
      )}

      {/* Action buttons */}
      <div className="flex flex-wrap gap-2 mb-6">
        {(user?.id === detail.author.id || user?.role === 'admin') && (
          <>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => setEditOpen(true)}>
              <Edit3 className="w-4 h-4" />编辑
            </Button>
            <Button variant="outline" size="sm" className="gap-2 text-[#EF4444] border-[#EF4444]/30 hover:bg-[#EF4444]/10" onClick={async () => {
              if (!window.confirm('确定要永久删除该内容吗？此操作不可恢复。')) return
              const res = await fetch(`/api/contents/${detail.id}`, { method: 'DELETE' })
              if (res.ok) { navigate('/collaboration') }
              else { const d = await res.json().catch(() => ({})); alert(d.error || '删除失败') }
            }}>
              <Trash2 className="w-4 h-4" />删除
            </Button>
          </>
        )}
        {/* Apply button (not author, published) */}
        {user && !isAuthor && detail.status === 'published' && !detail.applications?.some(a => a.applicant.id === user.id) && (
          <Button onClick={() => document.getElementById('apply-form')?.scrollIntoView({ behavior: 'smooth' })} className="gap-2">
            <Send className="w-4 h-4" />
            申请承接
          </Button>
        )}
        {user && !isAuthor && detail.status === 'published' && detail.applications?.some(a => a.applicant.id === user.id && a.status === 'pending') && (
          <Button disabled variant="outline" className="gap-2">
            <Clock className="w-4 h-4" />
            已申请，等待审核
          </Button>
        )}
        {/* Complete (participant, claimed) */}
        {isParticipant && detail.status === 'claimed' && (
          <Button onClick={handleComplete} disabled={actionLoading === 'complete'} className="gap-2">
            <CheckCircle className="w-4 h-4" />
            {actionLoading === 'complete' ? '处理中...' : '标记完成'}
          </Button>
        )}
        {/* Release (claimant, claimed) */}
        {isClaimant && detail.status === 'claimed' && (
          <Button onClick={handleRelease} disabled={actionLoading === 'release'} variant="outline" className="gap-2">
            <CornerDownLeft className="w-4 h-4" />
            {actionLoading === 'release' ? '处理中...' : '释放需求'}
          </Button>
        )}
        {/* Message */}
        {user && !isAuthor && (
          <Button variant="outline" onClick={() => navigate(`/messages/${detail.author.id}`)} className="gap-2">
            <MessageCircle className="w-4 h-4" />
            私信
          </Button>
        )}
        {user && !isAuthor && <ReportButton contentId={detail.id} />}
        {isAuthor && (detail.status === 'rejected' || detail.status === 'withdrawn') && (
          <AppealButton contentId={detail.id} onAppealed={fetchDetail} />
        )}
      </div>

      {/* Publisher: Applications queue */}
      {isAuthor && detail.status === 'published' && pendingApps.length > 0 && (
        <Card className="mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-heading">
              申请队列 ({pendingApps.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingApps.map((app, i) => (
              <div key={app.id} className="flex items-start justify-between p-4 bg-secondary/20 rounded-lg">
                <div className="flex gap-3 min-w-0">
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                      {i + 1}
                    </span>
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={app.applicant.avatar} />
                      <AvatarFallback className="text-xs bg-secondary">{app.applicant.username.slice(0, 2)}</AvatarFallback>
                    </Avatar>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{app.applicant.username}</p>
                    {app.message && <p className="text-xs text-muted-foreground mt-0.5">{app.message}</p>}
                    <p className="text-xs text-muted-foreground mt-1">{new Date(app.createdAt).toLocaleString('zh-CN')}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-4 shrink-0">
                  <Button
                    size="sm" variant="outline"
                    className="text-[#00FF88] border-[#00FF88]/30 hover:bg-[#00FF88]/[0.06]"
                    onClick={() => handleAppAction(app.id, 'accept')}
                    disabled={actionLoading === app.id}
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    {actionLoading === app.id ? '...' : '接受'}
                  </Button>
                  <Button
                    size="sm" variant="outline"
                    className="text-[#EF4444] border-[#EF4444]/30 hover:bg-[#EF4444]/10"
                    onClick={() => handleAppAction(app.id, 'reject')}
                    disabled={actionLoading === app.id}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    {actionLoading === app.id ? '...' : '拒绝'}
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Apply form */}
      {user && !isAuthor && detail.status === 'published' && !detail.applications?.some(a => a.applicant.id === user.id) && (
        <Card id="apply-form" className="mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-heading">申请承接</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              placeholder="介绍一下自己的优势和经验..."
              value={applyMsg}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setApplyMsg(e.target.value)}
              rows={3}
              className="bg-secondary/20 border-0 resize-none"
            />
            <Button onClick={handleApply} disabled={applying} className="gap-2">
              <Send className="w-4 h-4" />
              {applying ? '提交中...' : '提交申请'}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Reviews */}
      {detail.status === 'completed' && (
        <Card className="mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <Star className="w-4 h-4 text-[#F59E0B]" />
              评价
            </CardTitle>
          </CardHeader>
          <CardContent>
            {detail.reviews?.length > 0 ? (
              <div className="space-y-3 mb-4">
                {detail.reviews.map((r, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-secondary/20 rounded-lg">
                    <Avatar className="h-7 w-7 shrink-0">
                      <AvatarImage src={r.reviewer.avatar} />
                      <AvatarFallback className="text-xs bg-secondary">{r.reviewer.username.slice(0, 2)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{r.reviewer.username}</span>
                        <div className="flex gap-0.5">
                          {Array.from({ length: 5 }).map((_, j) => (
                            <Star key={j} className={`w-3 h-3 ${j < r.rating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-muted-foreground/30'}`} />
                          ))}
                        </div>
                      </div>
                      {r.review && <p className="text-sm text-muted-foreground mt-0.5">{r.review}</p>}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground mb-4">暂无评价</p>
            )}

            {/* Review form */}
            {isParticipant && !hasReviewed && (
              <div className="space-y-3 p-4 bg-secondary/20 rounded-lg">
                <p className="text-sm font-medium">提交评价</p>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map(n => (
                    <button key={n} onClick={() => setReviewRating(n)}>
                      <Star className={`w-5 h-5 ${n <= reviewRating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-muted-foreground/30'}`} />
                    </button>
                  ))}
                </div>
                <Textarea
                  placeholder="写下你的评价..."
                  value={reviewText}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setReviewText(e.target.value)}
                  rows={2}
                  className="bg-secondary/50 border-0 resize-none"
                />
                <Button onClick={handleReview} disabled={submittingReview} size="sm" className="gap-2">
                  <Star className="w-3.5 h-3.5" />
                  {submittingReview ? '提交中...' : '提交评价'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {detail && (
        <EditContentDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          contentId={id!}
          contentType="collaboration"
          initialData={{
            title: detail.title,
            body: detail.content,
            summary: '',
            tags: detail.tags,
            extra: detail.extra || {},
          }}
          onSaved={fetchDetail}
        />
      )}
    </div>
  )
}
