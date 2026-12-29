import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useAuthStore } from '@/store/authStore'
import { ErrorRetry } from '@/components/common'
import type { Notification } from '@/types'
import { ArrowLeft, Bell, CheckCheck, UserPlus, MessageCircle, Users } from 'lucide-react'

const TYPE_CONFIG: Record<string, { label: string; icon: typeof Bell }> = {
  friend_request: { label: '好友请求', icon: UserPlus },
  friend_accepted: { label: '好友通过', icon: Users },
  new_comment: { label: '新评论', icon: MessageCircle },
  new_answer: { label: '新回答', icon: MessageCircle },
  new_follower: { label: '新粉丝', icon: UserPlus },
}

const PAGE_SIZE = 20

export function NotificationsPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [markingAll, setMarkingAll] = useState(false)

  const fetchNotifications = useCallback(async (pageNum: number, append: boolean) => {
    try {
      const res = await fetch(`/api/notifications?page=${pageNum}&limit=${PAGE_SIZE}`)
      const data = await res.json()
      if (append) {
        setNotifications(prev => [...prev, ...data.items])
      } else {
        setNotifications(data.items)
      }
      setTotalPages(data.totalPages)
      setPage(data.page)
    } catch (err) {
      if (!append) setError('加载失败，请稍后重试')
    }
  }, [])

  useEffect(() => {
    if (!user) { navigate('/login'); return }
    setLoading(true)
    setError(null)
    fetchNotifications(1, false).finally(() => setLoading(false))
  }, [user, navigate, fetchNotifications])

  const handleLoadMore = async () => {
    setLoadingMore(true)
    await fetchNotifications(page + 1, true)
    setLoadingMore(false)
  }

  const handleClick = async (notif: Notification) => {
    if (!notif.read) {
      fetch(`/api/notifications/${notif.id}/read`, { method: 'POST' }).catch(() => {})
      setNotifications(prev =>
        prev.map(n => n.id === notif.id ? { ...n, read: true } : n)
      )
    }
    if (notif.link) {
      navigate(notif.link)
    }
  }

  const handleReadAll = async () => {
    setMarkingAll(true)
    try {
      await fetch('/api/notifications/read-all', { method: 'POST' })
      setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    } catch { /* ignore */ }
    setMarkingAll(false)
  }

  if (!user) return null

  return (
    <div className="max-w-2xl mx-auto">
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
        返回
      </button>

      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold font-heading">通知</h1>
        {notifications.some(n => !n.read) && (
          <Button variant="outline" size="sm" onClick={handleReadAll} disabled={markingAll} className="gap-1.5">
            <CheckCheck className="w-3.5 h-3.5" />
            {markingAll ? '处理中...' : '全部已读'}
          </Button>
        )}
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} className="animate-pulse ">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-10 h-10 bg-muted rounded-full shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 bg-muted rounded w-2/3" />
                  <div className="h-2.5 bg-muted rounded w-1/3" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : error ? (
        <ErrorRetry message={error} onRetry={() => { setError(null); setLoading(true); fetchNotifications(1, false).finally(() => setLoading(false)) }} />
      ) : notifications.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Bell className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" />
          <p className="text-sm">暂无通知</p>
        </div>
      ) : (
        <>
          <div className="space-y-1">
            {notifications.map((notif, i) => {
              const cfg = TYPE_CONFIG[notif.type] || { label: notif.type, icon: Bell }
              return (
                <Card
                  key={notif.id}
                  className={`cursor-pointer hover:bg-secondary/30 transition-colors animate-fade-in-up ${
                    !notif.read ? 'border-l-2 border-l-primary rounded-l-none' : ''
                  }`}
                  style={{ animationDelay: `${i * 40}ms` }}
                  onClick={() => handleClick(notif)}
                >
                  <CardContent className="p-3 flex items-center gap-3">
                    <Avatar className="h-9 w-9 shrink-0 ring-1 ring-border">
                      <AvatarImage src={notif.fromUser?.avatar || ''} />
                      <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">
                        {notif.fromUser?.username?.slice(0, 2) || '系'}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-sm font-medium">{notif.fromUser?.username || '系统'}</span>
                        <Badge variant="secondary" className="text-xs font-normal bg-primary/8 text-primary gap-0.5">
                          {(() => { const Icon = cfg.icon; return <Icon className="w-2.5 h-2.5" /> })()}
                          {cfg.label}
                        </Badge>
                        {!notif.read && <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />}
                      </div>
                      <p className="text-sm text-muted-foreground truncate">{notif.message}</p>
                      <p className="text-xs text-muted-foreground/85 mt-0.5">
                        {new Date(notif.createdAt).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          {page < totalPages && (
            <div className="text-center mt-6">
              <Button variant="outline" size="sm" onClick={handleLoadMore} disabled={loadingMore} className="gap-1.5">
                {loadingMore ? '加载中...' : '加载更多'}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
