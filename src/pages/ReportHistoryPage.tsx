import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuthStore } from '@/store/authStore'
import { ErrorRetry } from '@/components/common'
import type { Report, Appeal } from '@/types'
import { ArrowLeft, Flag, ShieldAlert } from 'lucide-react'

const TYPE_LABELS: Record<string, string> = {
  knowledge: '知无涯',
  community: '社区',
  collaboration: '协作',
  news: '资讯',
}

const TYPE_ROUTES: Record<string, string> = {
  knowledge: '/zhizhiwu',
  community: '/community',
  collaboration: '/collaboration',
  news: '/news',
}

const REASON_LABELS: Record<string, string> = {
  spam: '垃圾广告',
  inappropriate: '不当内容',
  misinformation: '虚假信息',
  harassment: '骚扰/攻击',
  copyright: '侵权',
  other: '其他',
}

const STATUS_BADGE: Record<string, string> = {
  pending: 'bg-yellow-500/15 text-yellow-600 border-yellow-500/20',
  auto_confirmed: 'bg-red-500/15 text-red-600 border-red-500/20',
  auto_cleared: 'bg-green-500/15 text-green-600 border-green-500/20',
  manual_confirmed: 'bg-red-500/15 text-red-600 border-red-500/20',
  manual_cleared: 'bg-green-500/15 text-green-600 border-green-500/20',
  approved: 'bg-green-500/15 text-green-600 border-green-500/20',
  rejected: 'bg-red-500/15 text-red-600 border-red-500/20',
}

const STATUS_LABELS_EXTRA: Record<string, string> = {
  pending: '待处理',
  auto_confirmed: '自动确认',
  auto_cleared: '自动清除',
  manual_confirmed: '已确认',
  manual_cleared: '已清除',
  approved: '已通过',
  rejected: '已驳回',
}

export function ReportHistoryPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [tab, setTab] = useState('reports')
  const [reports, setReports] = useState<Report[]>([])
  const [appeals, setAppeals] = useState<Appeal[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) { navigate('/login'); return }
    setLoading(true)
    setError(null)
    Promise.all([
      fetch('/api/reports').then(r => r.json()),
      fetch('/api/appeals').then(r => r.json()),
    ]).then(([reportData, appealData]) => {
      setReports(Array.isArray(reportData) ? reportData : [])
      setAppeals(Array.isArray(appealData) ? appealData : [])
    }).catch(err => {
      console.error('ReportHistoryPage fetch error:', err)
      setError('加载失败，请稍后重试')
    }).finally(() => setLoading(false))
  }, [user, navigate])

  if (!user) return null

  return (
    <div className="max-w-3xl mx-auto">
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
        返回
      </button>

      <h1 className="text-2xl font-bold font-[family-name:var(--font-heading)] mb-6">举报与申诉</h1>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-secondary/50 mb-6">
          <TabsTrigger value="reports" className="gap-1.5">
            <Flag className="w-3.5 h-3.5" />我的举报 ({reports.length})
          </TabsTrigger>
          <TabsTrigger value="appeals" className="gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5" />我的申诉 ({appeals.length})
          </TabsTrigger>
        </TabsList>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="animate-pulse border-0 shadow-sm">
                <CardHeader className="space-y-2 p-5">
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-3 bg-muted rounded w-full" />
                </CardHeader>
              </Card>
            ))}
          </div>
        ) : error ? (
          <ErrorRetry message={error} onRetry={() => { setError(null); setLoading(true); Promise.all([fetch('/api/reports').then(r => r.json()), fetch('/api/appeals').then(r => r.json())]).then(([reportData, appealData]) => { setReports(Array.isArray(reportData) ? reportData : []); setAppeals(Array.isArray(appealData) ? appealData : []); }).catch(err => { console.error(err); setError('加载失败') }).finally(() => setLoading(false)) }} />
        ) : tab === 'reports' ? (
          reports.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Flag className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-sm">暂无举报记录</p>
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map((report, i) => (
                <Card
                  key={report.id}
                  className="card-hover cursor-pointer border-0 shadow-sm animate-fade-in-up"
                  style={{ animationDelay: `${i * 60}ms` }}
                  onClick={() => {
                    const route = TYPE_ROUTES[report.contentType || ''] || '/community'
                    navigate(`${route}/${report.contentId}`)
                  }}
                >
                  <CardHeader className="p-4">
                    <div className="flex items-center gap-2 mb-1.5">
                      {report.contentType && (
                        <Badge variant="secondary" className="text-[10px] font-normal bg-primary/8 text-primary">
                          {TYPE_LABELS[report.contentType] || report.contentType}
                        </Badge>
                      )}
                      <Badge variant="outline" className={`text-[10px] font-normal ${STATUS_BADGE[report.status] || ''}`}>
                        {STATUS_LABELS_EXTRA[report.status] || report.status}
                      </Badge>
                    </div>
                    <CardTitle className="text-base">{report.title || `内容 #${report.contentId}`}</CardTitle>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span>原因：{REASON_LABELS[report.reason] || report.reason}</span>
                      <span>{new Date(report.createdAt).toLocaleDateString('zh-CN')}</span>
                    </div>
                  </CardHeader>
                </Card>
              ))}
            </div>
          )
        ) : (
          appeals.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <ShieldAlert className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-sm">暂无申诉记录</p>
            </div>
          ) : (
            <div className="space-y-3">
              {appeals.map((appeal, i) => (
                <Card
                  key={appeal.id}
                  className="card-hover cursor-pointer border-0 shadow-sm animate-fade-in-up"
                  style={{ animationDelay: `${i * 60}ms` }}
                  onClick={() => {
                    const route = TYPE_ROUTES[appeal.contentType || ''] || '/community'
                    navigate(`${route}/${appeal.contentId}`)
                  }}
                >
                  <CardHeader className="p-4">
                    <div className="flex items-center gap-2 mb-1.5">
                      {appeal.contentType && (
                        <Badge variant="secondary" className="text-[10px] font-normal bg-primary/8 text-primary">
                          {TYPE_LABELS[appeal.contentType] || appeal.contentType}
                        </Badge>
                      )}
                      <Badge variant="outline" className={`text-[10px] font-normal ${STATUS_BADGE[appeal.status] || ''}`}>
                        {STATUS_LABELS_EXTRA[appeal.status] || appeal.status}
                      </Badge>
                    </div>
                    <CardTitle className="text-base">{appeal.title || `内容 #${appeal.contentId}`}</CardTitle>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span>理由：{appeal.reason}</span>
                      <span>{new Date(appeal.createdAt).toLocaleDateString('zh-CN')}</span>
                    </div>
                  </CardHeader>
                </Card>
              ))}
            </div>
          )
        )}
      </Tabs>
    </div>
  )
}
