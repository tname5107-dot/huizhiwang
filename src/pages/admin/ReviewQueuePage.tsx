import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { FileCheck, EyeOff, Trash2, Flag, CheckSquare, Square } from 'lucide-react'
import { QueueItemCard, type QueueItem } from '@/components/admin/QueueItemCard'
import { ReportCard, type ReportItem } from '@/components/admin/ReportCard'

export function ReviewQueuePage() {
  const [filter, setFilter] = useState('pending')
  const [items, setItems] = useState<QueueItem[]>([])
  const [reports, setReports] = useState<ReportItem[]>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [selectedReports, setSelectedReports] = useState<Set<string>>(new Set())
  const [batchLoading, setBatchLoading] = useState(false)

  const toggleSelectReport = (id: string) => {
    setSelectedReports(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectAll = () => {
    const pendingReports = reports.filter(r => r.status === 'pending')
    if (selectedReports.size === pendingReports.length && pendingReports.length > 0) {
      setSelectedReports(new Set())
    } else {
      setSelectedReports(new Set(pendingReports.map(r => r.id)))
    }
  }

  const handleBatchReportAction = async (action: string) => {
    if (selectedReports.size === 0) return
    const label = action === 'hide' ? '隐藏' : action === 'delete' ? '删除' : '忽略'
    if (!window.confirm(`确定要批量${label} ${selectedReports.size} 条举报吗？`)) return
    setBatchLoading(true)
    const res = await fetch('/api/admin/review/reports/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: Array.from(selectedReports), action }),
    })
    if (res.ok) {
      const data = await res.json()
      setReports(prev => prev.filter(r => !selectedReports.has(r.id)))
      setSelectedReports(new Set())
      if (data.count > 0) alert(`成功${label}了 ${data.count} 条举报`)
    } else {
      const data = await res.json().catch(() => ({}))
      alert(data.error || '批量操作失败')
    }
    setBatchLoading(false)
  }

  const fetchQueue = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (filter === 'pending') params.set('status', 'pending')
    else if (filter === 'flagged') params.set('status', 'flagged')
    else if (filter === 'hidden') params.set('status', 'hidden')
    else if (filter === 'appealing') params.set('status', 'appealing')
    fetch(`/api/admin/review/queue?${params}`)
      .then(r => r.json())
      .then(data => { setItems(data.items); setLoading(false) })
      .catch(() => setLoading(false))
  }, [filter])

  const fetchReports = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (filter === 'resolved') params.set('status', 'resolved')
    else params.set('status', 'pending')
    fetch(`/api/admin/review/reports?${params}`)
      .then(r => r.json())
      .then(data => { setReports(data.items); setLoading(false) })
      .catch(() => setLoading(false))
  }, [filter])

  useEffect(() => {
    if (filter === 'reports' || filter === 'resolved') {
      fetchReports()
    } else {
      fetchQueue()
    }
  }, [filter, fetchQueue, fetchReports])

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

  const handleReportAction = async (reportId: string, action: string) => {
    if (action === 'delete' && !window.confirm('确定要永久删除该内容吗？此操作不可恢复。')) return
    if (action === 'hide' && !window.confirm('确定要隐藏该内容吗？隐藏后仅作者和管理员可见。')) return
    if (action === 'dismiss' && !window.confirm('确定要忽略该举报吗？内容将保持可见。')) return
    if (action === 'restore' && !window.confirm('确定要恢复该内容吗？内容将重新变为公开可见。')) return
    setActionLoading(reportId)
    const res = await fetch(`/api/admin/review/reports/${reportId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    if (res.ok) {
      setReports(prev => prev.filter(r => r.id !== reportId))
    } else {
      const data = await res.json().catch(() => ({}))
      alert(data.error || '操作失败')
    }
    setActionLoading(null)
  }

  const isReportTab = filter === 'reports' || filter === 'resolved'

  if (loading) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold font-heading">审核队列</h1>
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i} className="animate-pulse ">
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
      <h1 className="text-2xl font-bold mb-4 font-heading">审核队列</h1>

      <Tabs value={filter} onValueChange={setFilter} className="mb-4">
        <TabsList className="bg-secondary/50">
          <TabsTrigger value="all" className="text-sm">全部</TabsTrigger>
          <TabsTrigger value="pending" className="text-sm">待审核</TabsTrigger>
          <TabsTrigger value="reports" className="text-sm">被举报</TabsTrigger>
          <TabsTrigger value="resolved" className="text-sm">已处理</TabsTrigger>
          <TabsTrigger value="hidden" className="text-sm">违禁词拦截</TabsTrigger>
          <TabsTrigger value="appealing" className="text-sm">申诉中</TabsTrigger>
        </TabsList>
      </Tabs>

      {isReportTab ? (
        reports.length === 0 ? (
          <div className="text-center py-20">
            <Flag className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground">{filter === 'resolved' ? '没有已处理的举报' : '没有待处理的举报'}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {selectedReports.size > 0 && (
              <div className="flex items-center gap-3 p-3 bg-primary/5 border border-primary/20 rounded-lg sticky top-0 z-10 backdrop-blur">
                <span className="text-sm font-medium">已选 {selectedReports.size} 条</span>
                <div className="flex items-center gap-2 ml-auto">
                  <Button size="sm" variant="outline" className="gap-1 text-[#F59E0B] border-[#F59E0B]/30 hover:bg-[#F59E0B]/10"
                    onClick={() => handleBatchReportAction('hide')} disabled={batchLoading}>
                    <EyeOff className="w-3.5 h-3.5" />批量隐藏
                  </Button>
                  <Button size="sm" variant="outline" className="gap-1 text-[#00FF88] border-[#00FF88]/30 hover:bg-[#00FF88]/[0.06]"
                    onClick={() => handleBatchReportAction('dismiss')} disabled={batchLoading}>
                    <FileCheck className="w-3.5 h-3.5" />批量忽略
                  </Button>
                  <Button size="sm" variant="outline" className="gap-1 text-[#EF4444] border-[#EF4444]/30 hover:bg-[#EF4444]/10"
                    onClick={() => handleBatchReportAction('delete')} disabled={batchLoading}>
                    <Trash2 className="w-3.5 h-3.5" />批量删除
                  </Button>
                </div>
              </div>
            )}
            {filter === 'reports' && reports.length > 0 && (
              <button onClick={toggleSelectAll} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
                {selectedReports.size === reports.filter(r => r.status === 'pending').length && reports.filter(r => r.status === 'pending').length > 0
                  ? <CheckSquare className="w-4 h-4 text-primary" />
                  : <Square className="w-4 h-4" />
                }
                全选 ({reports.filter(r => r.status === 'pending').length}条待处理)
              </button>
            )}
            {reports.map(report => (
              <ReportCard
                key={report.id}
                report={report}
                selected={selectedReports.has(report.id)}
                onToggleSelect={toggleSelectReport}
                actionLoading={actionLoading}
                onAction={handleReportAction}
                showCheckbox={report.status === 'pending'}
              />
            ))}
          </div>
        )
      ) : (
        items.length === 0 ? (
          <div className="text-center py-20">
            <FileCheck className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground">没有需要审核的内容</p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map(item => (
              <QueueItemCard key={item.id} item={item} actionLoading={actionLoading} onAction={handleAction} />
            ))}
          </div>
        )
      )}
    </div>
  )
}
