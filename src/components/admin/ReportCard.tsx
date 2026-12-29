import { Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FileCheck, EyeOff, Trash2, RotateCcw, CheckSquare, Square } from 'lucide-react'

interface ReportItem {
  id: string
  contentId: string
  reason: string
  detail: string
  status: string
  createdAt: string
  reporter: { id: string; username: string; avatar: string }
  title: string
  contentType: string
  contentStatus: string
  author: { id: string; username: string; avatar: string }
}

const TYPE_LABELS: Record<string, string> = {
  knowledge: '知无涯',
  community: '社区',
  collaboration: '协作',
  news: '资讯',
}

const REASON_LABELS: Record<string, string> = {
  spam: '垃圾广告',
  inappropriate: '不当内容',
  misinformation: '虚假信息',
  harassment: '骚扰/人身攻击',
  copyright: '侵权',
  other: '其他',
}

interface ReportCardProps {
  report: ReportItem
  selected: boolean
  onToggleSelect: (id: string) => void
  actionLoading: string | null
  onAction: (reportId: string, action: string) => void
  showCheckbox: boolean
}

export function ReportCard({ report, selected, onToggleSelect, actionLoading, onAction, showCheckbox }: ReportCardProps) {
  return (
    <Card className={selected ? 'ring-2 ring-primary/30' : ''}>
      <CardContent className="p-5">
        <div className="flex items-start gap-3">
          {showCheckbox && (
            <button
              onClick={() => onToggleSelect(report.id)}
              className="mt-0.5 shrink-0 text-muted-foreground hover:text-primary transition-colors"
            >
              {selected ? <CheckSquare className="w-4 h-4 text-primary" /> : <Square className="w-4 h-4" />}
            </button>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="secondary" className="text-xs font-normal bg-primary/8 text-primary">
                {TYPE_LABELS[report.contentType] || report.contentType}
              </Badge>
              <Badge variant="outline" className="text-xs font-normal border-[#EF4444]/30 text-[#EF4444] bg-[#EF4444]/10">
                {REASON_LABELS[report.reason] || report.reason}
              </Badge>
              <span className="text-xs text-muted-foreground">举报人: {report.reporter.username}</span>
              <span className="text-xs text-muted-foreground">{new Date(report.createdAt).toLocaleDateString('zh-CN')}</span>
            </div>
            <h3 className="font-medium mb-1">{report.title}</h3>
            <p className="text-xs text-muted-foreground mb-2">
              作者: <Link to={`/users/${report.author.id}`} className="hover:underline">{report.author.username}</Link> · 状态: {report.contentStatus}
            </p>
            {report.detail && (
              <div className="p-3 bg-[#EF4444]/5 border border-[#EF4444]/20 rounded-lg mb-2">
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium text-[#EF4444]">举报说明:</span> {report.detail}
                </p>
              </div>
            )}
          </div>
          {report.status === 'pending' && (
            <div className="flex items-center gap-2 shrink-0 ml-4">
              <Button size="sm" variant="outline" className="gap-1 text-[#F59E0B] border-[#F59E0B]/30 hover:bg-[#F59E0B]/10"
                onClick={() => onAction(report.id, 'hide')} disabled={actionLoading === report.id}>
                <EyeOff className="w-3.5 h-3.5" />隐藏
              </Button>
              <Button size="sm" variant="outline" className="gap-1 text-[#EF4444] border-[#EF4444]/30 hover:bg-[#EF4444]/10"
                onClick={() => onAction(report.id, 'delete')} disabled={actionLoading === report.id}>
                <Trash2 className="w-3.5 h-3.5" />删除
              </Button>
              <Button size="sm" variant="outline" className="gap-1 text-[#00FF88] border-[#00FF88]/30 hover:bg-[#00FF88]/10"
                onClick={() => onAction(report.id, 'dismiss')} disabled={actionLoading === report.id}>
                <FileCheck className="w-3.5 h-3.5" />忽略
              </Button>
            </div>
          )}
          {report.status !== 'pending' && (
            <div className="flex items-center gap-2 shrink-0 ml-4">
              {report.status === 'manual_confirmed' && (
                <Button size="sm" variant="outline" className="gap-1 text-[#00E5FF] border-[#00E5FF]/30 hover:bg-[#00E5FF]/10"
                  onClick={() => onAction(report.id, 'restore')} disabled={actionLoading === report.id}>
                  <RotateCcw className="w-3.5 h-3.5" />恢复
                </Button>
              )}
              <Badge variant="secondary" className="text-xs">
                {report.status === 'manual_confirmed' ? '已确认' : '已忽略'}
              </Badge>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
