import { useState, useEffect, useCallback } from 'react'
import DOMPurify from 'dompurify'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { STATUS_COLORS, STATUS_LABELS, type ContentStatus } from '@/types'
import { FileCheck, XCircle, Ban, Eye, EyeOff, Trash2 } from 'lucide-react'

interface QueueItem {
  id: string
  contentType: string
  title: string
  summary: string
  body: string
  extra: Record<string, string>
  tags: string[]
  status: ContentStatus
  source: string
  author: { id: string; username: string; avatar: string }
  createdAt: string
  reviewLogs: Array<{ action: string; reason: string; operatorType: string; createdAt: string }>
}

const TYPE_LABELS: Record<string, string> = {
  knowledge: '知无涯',
  community: '社区',
  collaboration: '协作',
  news: '资讯',
}

export function ReviewQueuePage() {
  const [filter, setFilter] = useState('pending')
  const [items, setItems] = useState<QueueItem[]>([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  const fetchQueue = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (filter === 'pending') params.set('status', 'pending')
    else if (filter === 'flagged') params.set('status', 'flagged')
    fetch(`/api/admin/review/queue?${params}`)
      .then(r => r.json())
      .then(data => { setItems(data.items); setLoading(false) })
      .catch(() => setLoading(false))
  }, [filter])

  useEffect(() => { fetchQueue() }, [fetchQueue])

  const handleAction = async (id: string, action: string) => {
    if (action === 'hide' || action === 'delete') {
      if (!window.confirm(action === 'delete' ? '确定要永久删除该内容吗？此操作不可恢复。' : '确定要隐藏该内容吗？隐藏后仅作者和管理员可见。')) return
    }
    setActionLoading(id)
    const res = await fetch(`/api/admin/review/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    if (res.ok) {
      setItems(prev => prev.filter(i => i.id !== id))
    } else {
      const data = await res.json().catch(() => ({}))
      alert(data.error || '操作失败')
    }
    setActionLoading(null)
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold font-[family-name:var(--font-heading)]">审核队列</h1>
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i} className="animate-pulse border-0 shadow-sm">
            <CardContent className="p-5 space-y-2">
              <div className="h-3 bg-muted rounded w-16" />
              <div className="h-5 bg-muted rounded w-2/3" />
              <div className="h-3 bg-muted rounded w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4 font-[family-name:var(--font-heading)]">审核队列</h1>

      <Tabs value={filter} onValueChange={setFilter} className="mb-4">
        <TabsList className="bg-secondary/50">
          <TabsTrigger value="all" className="text-sm">全部</TabsTrigger>
          <TabsTrigger value="pending" className="text-sm">待审核</TabsTrigger>
          <TabsTrigger value="flagged" className="text-sm">被举报</TabsTrigger>
        </TabsList>
      </Tabs>

      {items.length === 0 ? (
        <div className="text-center py-20">
          <FileCheck className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-muted-foreground">没有需要审核的内容</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map(item => (
            <Card key={item.id} className="border-0 shadow-sm">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="secondary" className="text-xs font-normal bg-primary/8 text-primary">
                        {TYPE_LABELS[item.contentType] || item.contentType}
                      </Badge>
                      <Badge className={`text-xs font-normal border ${STATUS_COLORS[item.status]}`}>
                        {STATUS_LABELS[item.status]}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{item.author.username}</span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(item.createdAt).toLocaleDateString('zh-CN')}
                      </span>
                    </div>
                    <h3 className="font-medium mb-1">{item.title}</h3>
                    {item.summary && (
                      <p className="text-sm text-muted-foreground line-clamp-2">{item.summary}</p>
                    )}
                    {expanded === item.id && (
                      <div className="mt-3 p-4 bg-secondary/20 rounded-lg text-sm leading-relaxed prose prose-sm max-w-none"
                           dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(item.body || '<p>无内容</p>') }} />
                    )}

                    {item.reviewLogs?.length > 0 && (
                      <div className="mt-3 space-y-1">
                        {item.reviewLogs.slice(0, 3).map((log, i) => (
                          <p key={i} className="text-xs text-muted-foreground">
                            [{log.operatorType === 'auto' ? '自动' : '人工'}] {log.action} — {log.reason}
                            <span className="ml-2">{new Date(log.createdAt).toLocaleString('zh-CN')}</span>
                          </p>
                        ))}
                      </div>
                    )}

                    <button
                      onClick={() => setExpanded(expanded === item.id ? null : item.id)}
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-2"
                    >
                      <Eye className="w-3 h-3" />
                      {expanded === item.id ? '收起内容' : '查看内容'}
                    </button>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-4">
                    {item.status === 'flagged' && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1 text-amber-600 border-amber-300 hover:bg-amber-50"
                          onClick={() => handleAction(item.id, 'hide')}
                          disabled={actionLoading === item.id}
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                          隐藏
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1 text-red-600 border-red-300 hover:bg-red-50"
                          onClick={() => handleAction(item.id, 'delete')}
                          disabled={actionLoading === item.id}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          删除
                        </Button>
                      </>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1 text-green-600 border-green-300 hover:bg-green-50"
                      onClick={() => handleAction(item.id, 'approve')}
                      disabled={actionLoading === item.id}
                    >
                      <FileCheck className="w-3.5 h-3.5" />
                      {item.status === 'flagged' ? '恢复' : '通过'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1 text-red-600 border-red-300 hover:bg-red-50"
                      onClick={() => handleAction(item.id, item.status === 'flagged' ? 'withdraw' : 'reject')}
                      disabled={actionLoading === item.id}
                    >
                      {item.status === 'flagged' ? <Ban className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                      {item.status === 'flagged' ? '撤回' : '驳回'}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
