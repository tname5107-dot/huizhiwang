import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import DOMPurify from 'dompurify'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { useKnowledgeStore } from '@/store/knowledgeStore'
import { useAuthStore } from '@/store/authStore'
import { EDUCATION_LEVELS, STATUS_LABELS, STATUS_COLORS, type Comment, type ContentStatus } from '@/types'
import { Heart, Bookmark, MessageCircle, Download, ArrowLeft, Clock, User, Share2, Star, Edit3, Trash2 } from 'lucide-react'
import { ReportButton } from '@/components/content/ReportButton'
import { AppealButton } from '@/components/content/AppealButton'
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

  const handleComment = async () => {
    if (!newComment.trim() || !user) return
    setSubmitting(true)
    const res = await fetch(`/api/knowledge/${id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: newComment }),
    })
    const comment = await res.json()
    setComments(prev => [...prev, comment])
    setNewComment('')
    setSubmitting(false)
  }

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
          <Badge variant="secondary" className="text-xs font-normal bg-primary/8 text-primary">
            {EDUCATION_LEVELS.find(l => l.value === currentItem.educationLevel)?.label} · {currentItem.subject}
          </Badge>
          {currentItem.featured && (
            <Badge className="text-xs font-normal gap-1 bg-amber-500/15 text-amber-600 border-amber-500/20">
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

        <h1 className="text-3xl md:text-4xl font-bold mb-4 leading-tight font-[family-name:var(--font-heading)]">
          {currentItem.title}
          {user?.id === currentItem.author.id && currentItem.status && currentItem.status !== 'published' && (
            <Badge className={`ml-3 align-middle text-xs font-normal border ${STATUS_COLORS[currentItem.status] || ''}`}>
              {STATUS_LABELS[currentItem.status] || currentItem.status}
            </Badge>
          )}
        </h1>

        {/* Meta */}
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-8 pb-8 border-b">
          <div className="flex items-center gap-2">
            <Avatar className="h-8 w-8 ring-2 ring-primary/10">
              <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">
                {currentItem.author.username.slice(0, 2)}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-foreground font-medium text-sm">{currentItem.author.username}</p>
              <p className="text-xs">{currentItem.author.bio}</p>
            </div>
          </div>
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
            prose-p:my-3 prose-headings:font-[family-name:var(--font-heading)]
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
              <Button variant="outline" size="sm" className="gap-2 text-red-600 border-red-300 hover:bg-red-50" onClick={async () => {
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
          {user?.id === currentItem.author.id && currentItem.status && (currentItem.status === 'rejected' || currentItem.status === 'withdrawn') && (
            <AppealButton contentId={id!} onAppealed={() => setRetryKey(k => k + 1)} />
          )}
          <Button variant="outline" size="sm" className="gap-2 ml-auto">
            <Share2 className="w-4 h-4" />
            分享
          </Button>
        </div>

        {/* Comments section */}
        <section>
          <h2 className="text-xl font-semibold mb-6 font-[family-name:var(--font-heading)] flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-primary" />
            评论 ({comments.length})
          </h2>

          {user ? (
            <div className="flex gap-3 mb-8">
              <Avatar className="h-9 w-9 shrink-0 ring-2 ring-primary/10">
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
            <Card className="mb-8 bg-secondary/20 border-0 shadow-sm">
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
              <CommentCard key={comment.id} comment={comment} />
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
            extra: { educationLevel: currentItem.educationLevel, subject: currentItem.subject },
          }}
          onSaved={() => setRetryKey(k => k + 1)}
        />
      )}
    </div>
  )
}

function CommentCard({ comment }: { comment: Comment }) {
  return (
    <div className="flex gap-3 animate-fade-in-up">
      <Avatar className="h-8 w-8 shrink-0">
        <AvatarFallback className="text-xs bg-secondary text-secondary-foreground">
          {comment.author.username.slice(0, 2)}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-sm font-medium">{comment.author.username}</span>
          <span className="text-xs text-muted-foreground">
            {new Date(comment.createdAt).toLocaleDateString('zh-CN')}
          </span>
        </div>
        <p className="text-sm leading-relaxed">{comment.content}</p>
        {comment.replies.length > 0 && (
          <div className="mt-4 ml-4 space-y-4 pl-4 border-l-2 border-primary/10">
            {comment.replies.map(reply => (
              <CommentCard key={reply.id} comment={reply} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
