import { useState } from 'react'
import { Link } from 'react-router-dom'
import DOMPurify from 'dompurify'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { STATUS_COLORS, STATUS_LABELS, type ContentStatus } from '@/types'
import { FileCheck, XCircle, Ban, Eye, EyeOff, Trash2, RotateCcw } from 'lucide-react'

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

interface QueueItemCardProps {
  item: QueueItem
  actionLoading: string | null
  onAction: (id: string, action: string) => void
}

export function QueueItemCard({ item, actionLoading, onAction }: QueueItemCardProps) {
  const [expanded, setExpanded] = useState(false)

  return (
    <Card key={item.id}>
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
              <Link to={`/users/${item.author.id}`} className="text-xs text-muted-foreground hover:underline">{item.author.username}</Link>
              <span className="text-xs text-muted-foreground">
                {new Date(item.createdAt).toLocaleDateString('zh-CN')}
              </span>
            </div>
            <h3 className="font-medium mb-1">{item.title}</h3>
            {item.summary && (
              <p className="text-sm text-muted-foreground line-clamp-2">{item.summary}</p>
            )}
            {expanded && (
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
              onClick={() => setExpanded(!expanded)}
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-2"
            >
              <Eye className="w-3 h-3" />
              {expanded ? '收起内容' : '查看内容'}
            </button>
          </div>
          <div className="flex items-center gap-2 shrink-0 ml-4">
            {item.status === 'flagged' && (
              <>
                <Button size="sm" variant="outline" className="gap-1 text-[#F59E0B] border-[#F59E0B]/30 hover:bg-[#F59E0B]/10"
                  onClick={() => onAction(item.id, 'hide')} disabled={actionLoading === item.id}>
                  <EyeOff className="w-3.5 h-3.5" />隐藏
                </Button>
                <Button size="sm" variant="outline" className="gap-1 text-[#EF4444] border-[#EF4444]/30 hover:bg-[#EF4444]/10"
                  onClick={() => onAction(item.id, 'delete')} disabled={actionLoading === item.id}>
                  <Trash2 className="w-3.5 h-3.5" />删除
                </Button>
              </>
            )}
            {item.status === 'hidden' && (
              <>
                <Button size="sm" variant="outline" className="gap-1 text-[#00FF88] border-[#00FF88]/30 hover:bg-[#00FF88]/10"
                  onClick={() => onAction(item.id, 'approve')} disabled={actionLoading === item.id}>
                  <FileCheck className="w-3.5 h-3.5" />放行
                </Button>
                <Button size="sm" variant="outline" className="gap-1 text-[#EF4444] border-[#EF4444]/30 hover:bg-[#EF4444]/10"
                  onClick={() => onAction(item.id, 'reject')} disabled={actionLoading === item.id}>
                  <XCircle className="w-3.5 h-3.5" />确认违规
                </Button>
              </>
            )}
            {item.status === 'deleted' && (
              <Button size="sm" variant="outline" className="gap-1 text-[#00E5FF] border-[#00E5FF]/30 hover:bg-[#00E5FF]/10"
                onClick={() => onAction(item.id, 'restore')} disabled={actionLoading === item.id}>
                <RotateCcw className="w-3.5 h-3.5" />恢复
              </Button>
            )}
            {item.status === 'appealing' && (
              <>
                <Button size="sm" variant="outline" className="gap-1 text-[#00FF88] border-[#00FF88]/30 hover:bg-[#00FF88]/10"
                  onClick={() => onAction(item.id, 'restore')} disabled={actionLoading === item.id}>
                  <FileCheck className="w-3.5 h-3.5" />通过申诉
                </Button>
                <Button size="sm" variant="outline" className="gap-1 text-[#EF4444] border-[#EF4444]/30 hover:bg-[#EF4444]/10"
                  onClick={() => onAction(item.id, 'reject')} disabled={actionLoading === item.id}>
                  <XCircle className="w-3.5 h-3.5" />驳回申诉
                </Button>
              </>
            )}
            {(item.status === 'pending' || item.status === 'flagged') && (
              <>
                <Button size="sm" variant="outline" className="gap-1 text-[#00FF88] border-[#00FF88]/30 hover:bg-[#00FF88]/10"
                  onClick={() => onAction(item.id, 'approve')} disabled={actionLoading === item.id}>
                  <FileCheck className="w-3.5 h-3.5" />
                  {item.status === 'flagged' ? '恢复' : '通过'}
                </Button>
                <Button size="sm" variant="outline" className="gap-1 text-[#EF4444] border-[#EF4444]/30 hover:bg-[#EF4444]/10"
                  onClick={() => onAction(item.id, item.status === 'flagged' ? 'withdraw' : 'reject')} disabled={actionLoading === item.id}>
                  {item.status === 'flagged' ? <Ban className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                  {item.status === 'flagged' ? '撤回' : '驳回'}
                </Button>
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
