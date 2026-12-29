import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { useAuthStore } from '@/store/authStore'
import type { ColumnArticle, CandidateQuestion, ClusterGroup } from '@/types'
import { STATUS_LABELS, STATUS_COLORS } from '@/types'
import { SkeletonCard, EmptyState, ErrorRetry, AuthorLine, StatsLine } from '@/components/common'
import { Plus, Check, X, RefreshCw, BookOpen, ExternalLink, Sparkles, ListFilter, Send } from 'lucide-react'

export function ColumnManagePage() {
  const { user } = useAuthStore()
  const [drafts, setDrafts] = useState<ColumnArticle[]>([])
  const [published, setPublished] = useState<ColumnArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Pipeline trigger state
  const [dialogOpen, setDialogOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [adminNote, setAdminNote] = useState('')
  const [generating, setGenerating] = useState(false)
  const [generateResult, setGenerateResult] = useState<{ contentId?: string; message?: string } | null>(null)

  // V2: Candidate questions tab
  const [activeTab, setActiveTab] = useState('manage')
  const [candidates, setCandidates] = useState<CandidateQuestion[]>([])
  const [candidateLoading, setCandidateLoading] = useState(false)
  const [candidateError, setCandidateError] = useState<string | null>(null)
  const [clusters, setClusters] = useState<ClusterGroup[]>([])
  const [selectedCluster, setSelectedCluster] = useState<string | null>(null)
  const [selectingId, setSelectingId] = useState<string | null>(null)
  const [collecting, setCollecting] = useState(false)
  const [distilling, setDistilling] = useState(false)

  const fetchData = () => {
    setLoading(true)
    setError(null)
    Promise.all([
      fetch('/api/column/drafts').then(r => r.ok ? r.json() : Promise.reject(r.statusText)),
      fetch('/api/column?sort=newest&limit=20').then(r => r.ok ? r.json() : Promise.reject(r.statusText)),
    ])
      .then(([draftsData, publishedData]) => {
        setDrafts(Array.isArray(draftsData) ? draftsData : [])
        setPublished(Array.isArray(publishedData.items) ? publishedData.items : [])
      })
      .catch(err => {
        console.error('ColumnManagePage:', err)
        setError('加载失败，请确认已登录管理员账号')
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchData() }, [])

  const handleGenerate = async () => {
    if (!question.trim()) return
    setGenerating(true)
    setGenerateResult(null)
    try {
      const r = await fetch('/api/column/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: question.trim(), adminNote: adminNote.trim() || undefined }),
      })
      const result = await r.json()
      if (r.ok) {
        setGenerateResult(result)
        setQuestion('')
        setAdminNote('')
        setTimeout(() => {
          setDialogOpen(false)
          setGenerateResult(null)
          fetchData()
        }, 2000)
      } else {
        setGenerateResult({ message: result.error || '生成失败' })
      }
    } catch (err: any) {
      setGenerateResult({ message: err.message || '请求失败' })
    } finally {
      setGenerating(false)
    }
  }

  const handleReview = async (id: string, action: 'approve' | 'reject') => {
    const reason = action === 'reject' ? prompt('驳回原因（可选）：') : undefined
    try {
      const r = await fetch(`/api/column/${id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reason }),
      })
      if (r.ok) {
        fetchData()
      } else {
        const err = await r.json()
        alert(err.error || '操作失败')
      }
    } catch (err: any) {
      alert(err.message || '操作失败')
    }
  }

  // V2: Candidate management functions
  const fetchCandidates = () => {
    setCandidateLoading(true)
    setCandidateError(null)
    const url = selectedCluster
      ? `/api/column/candidates/list?status=pending&cluster=${encodeURIComponent(selectedCluster)}`
      : '/api/column/candidates/list?status=pending'
    fetch(url)
      .then(r => r.ok ? r.json() : Promise.reject(r.statusText))
      .then(data => setCandidates(data.items || []))
      .catch(err => { console.error('fetchCandidates:', err); setCandidateError('加载失败') })
      .finally(() => setCandidateLoading(false))
  }

  const fetchClusters = () => {
    fetch('/api/column/candidates/clusters')
      .then(r => r.ok ? r.json() : Promise.reject(r.statusText))
      .then(data => setClusters(data))
      .catch(() => {})
  }

  useEffect(() => {
    if (activeTab === 'candidates') {
      fetchCandidates()
      fetchClusters()
    }
  }, [activeTab, selectedCluster])

  const handleCollect = async () => {
    setCollecting(true)
    try {
      const r = await fetch('/api/column/collect', { method: 'POST' })
      const data = await r.json()
      alert(data.message || '采集任务已触发')
    } catch { alert('触发采集失败') }
    finally { setCollecting(false) }
  }

  const handleDistill = async () => {
    setDistilling(true)
    try {
      const r = await fetch('/api/column/distill', { method: 'POST' })
      const data = await r.json()
      alert(data.message || '蒸馏任务已触发')
    } catch { alert('触发蒸馏失败') }
    finally { setDistilling(false) }
  }

  const handleSelectCandidate = async (candidateId: string) => {
    setSelectingId(candidateId)
    try {
      const r = await fetch('/api/column/candidates/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ candidateId }),
      })
      const data = await r.json()
      if (r.ok) {
        alert(`✅ 已选题！文章 ID: ${data.contentId.slice(0, 8)}... AI 正在生成中`)
        fetchCandidates()
      } else {
        alert(data.error || '选题失败')
      }
    } catch { alert('选题失败') }
    finally { setSelectingId(null) }
  }

  const handleDismissCandidate = async (candidateId: string) => {
    try {
      await fetch(`/api/column/candidates/${candidateId}/dismiss`, { method: 'POST' })
      fetchCandidates()
    } catch { alert('操作失败') }
  }

  if (user?.role !== 'admin') {
    return <EmptyState icon={BookOpen} title="需要管理员权限" description="此页面仅管理员可访问" />
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold font-heading">专栏管理</h1>
          <p className="text-sm text-muted-foreground mt-1">触发 AI 生成、审核草稿、管理已发布文章</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="manage">文章管理</TabsTrigger>
          <TabsTrigger value="candidates" className="gap-1">
            <Sparkles className="w-3.5 h-3.5" />
            候选问题
          </TabsTrigger>
        </TabsList>

        {/* ═══ Tab 1: 原有管理界面（generate dialog + drafts + published） ═══ */}
        <TabsContent value="manage">
          <div className="flex items-center justify-end mb-6">
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2">
                  <Plus className="w-4 h-4" />
                  输入问题生成文章
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>输入学生问题，触发 AI 生成</DialogTitle>
                  <DialogDescription>
                    AI 将执行 4 阶段流水线：深度搜索 → 提纲生成 → 正文撰写 → 润色打磨
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 mt-4">
                  <div>
                    <label className="text-sm font-medium mb-1 block">学生问题 *</label>
                    <Textarea
                      placeholder="例如：高中数学的函数概念应该怎么理解？有没有通俗易懂的讲解方式？"
                      value={question}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setQuestion(e.target.value)}
                      className="min-h-[100px]"
                      disabled={generating}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">补充说明（可选）</label>
                    <Input
                      placeholder="例如：目标读者是高一学生，需要侧重基础概念"
                      value={adminNote}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAdminNote(e.target.value)}
                      disabled={generating}
                    />
                  </div>

                  {generateResult && (
                    <div className={`p-3 rounded text-sm ${generateResult.contentId ? 'bg-[#00FF88]/[0.06] text-[#00CC6A] dark:bg-[#00FF88]/[0.15] dark:text-[#33FFA0]' : 'bg-[#EF4444]/10 text-[#DC2626] dark:bg-[#EF4444]/15 dark:text-[#FCA5A5]'}`}>
                      {generateResult.contentId
                        ? `✅ 生成任务已触发！文章 ID: ${generateResult.contentId.slice(0, 8)}... 请等待 2-3 分钟后刷新查看。`
                        : `❌ ${generateResult.message}`}
                    </div>
                  )}

                  <Button
                    onClick={handleGenerate}
                    disabled={!question.trim() || generating}
                    className="w-full gap-2"
                  >
                    {generating ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        正在提交...
                      </>
                    ) : (
                      <>
                        <BookOpen className="w-4 h-4" />
                        开始 AI 生成
                      </>
                    )}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {loading ? (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : error ? (
            <ErrorRetry message={error} onRetry={fetchData} />
          ) : (
            <div className="space-y-8">
              {/* Drafts awaiting review */}
              <section>
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <RefreshCw className="w-5 h-5 text-chart-2" />
                  待审核草稿 ({drafts.length})
                </h2>
                {drafts.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4">暂无待审核草稿</p>
                ) : (
                  <div className="space-y-3">
                    {drafts.map(draft => (
                      <Card key={draft.id} className="hover:border-primary/20 transition-colors">
                        <CardContent className="flex items-center justify-between py-4">
                          <div className="flex-1 min-w-0 mr-4">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="font-medium truncate">{draft.title}</h3>
                              <Badge className={STATUS_COLORS[draft.status || 'pending']}>
                                {STATUS_LABELS[draft.status || 'pending']}
                              </Badge>
                            </div>
                            {draft.sourceQuestion && (
                              <p className="text-xs text-muted-foreground line-clamp-1">
                                原问题：{draft.sourceQuestion}
                              </p>
                            )}
                            <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                              <AuthorLine author={draft.author} />
                              <span>{new Date(draft.createdAt).toLocaleDateString('zh-CN')}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Link to={`/column/${draft.id}`} target="_blank">
                              <Button variant="outline" size="sm" className="gap-1">
                                <ExternalLink className="w-3 h-3" />
                                预览
                              </Button>
                            </Link>
                            <Button
                              variant="default"
                              size="sm"
                              className="gap-1 bg-[#00FF88] hover:bg-[#00CC6A]"
                              onClick={() => handleReview(draft.id, 'approve')}
                            >
                              <Check className="w-3 h-3" />
                              发布
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              className="gap-1"
                              onClick={() => handleReview(draft.id, 'reject')}
                            >
                              <X className="w-3 h-3" />
                              驳回
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </section>

              {/* Published articles */}
              <section>
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-chart-3" />
                  已发布文章 ({published.length})
                </h2>
                {published.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4">暂无已发布文章</p>
                ) : (
                  <div className="space-y-3">
                    {published.map(item => (
                      <Card key={item.id} className="hover:border-primary/20 transition-colors">
                        <CardContent className="flex items-center justify-between py-4">
                          <div className="flex-1 min-w-0 mr-4">
                            <h3 className="font-medium truncate">{item.title}</h3>
                            {item.sourceQuestion && (
                              <p className="text-xs text-muted-foreground line-clamp-1">
                                原问题：{item.sourceQuestion}
                              </p>
                            )}
                            <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                              <StatsLine
                                likes={item.likesCount}
                                comments={item.commentsCount}
                                views={item.viewsCount}
                              />
                              <span>{new Date(item.publishedAt || item.createdAt).toLocaleDateString('zh-CN')}</span>
                            </div>
                          </div>
                          <Link to={`/column/${item.id}`} target="_blank">
                            <Button variant="outline" size="sm" className="gap-1">
                              <ExternalLink className="w-3 h-3" />
                              查看
                            </Button>
                          </Link>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </TabsContent>

        {/* ═══ Tab 2: 候选问题选题界面 ═══ */}
        <TabsContent value="candidates">
          {/* Action bar */}
          <div className="flex items-center gap-3 mb-4">
            <Button variant="outline" size="sm" onClick={handleCollect} disabled={collecting} className="gap-1">
              <RefreshCw className={`w-3.5 h-3.5 ${collecting ? 'animate-spin' : ''}`} />
              采集问题
            </Button>
            <Button variant="outline" size="sm" onClick={handleDistill} disabled={distilling} className="gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              蒸馏生成候选
            </Button>
            <Button variant="ghost" size="sm" onClick={() => { fetchCandidates(); fetchClusters(); }}>
              <RefreshCw className="w-3.5 h-3.5" />
            </Button>
          </div>

          {/* Cluster filter */}
          {clusters.length > 0 && (
            <div className="flex items-center gap-2 mb-4 flex-wrap">
              <ListFilter className="w-4 h-4 text-muted-foreground" />
              <Badge
                variant={selectedCluster === null ? 'default' : 'outline'}
                className="cursor-pointer text-xs"
                onClick={() => setSelectedCluster(null)}
              >
                全部 ({candidates.length})
              </Badge>
              {clusters.map(c => (
                <Badge
                  key={c.clusterId}
                  variant={selectedCluster === c.clusterId ? 'default' : 'outline'}
                  className="cursor-pointer text-xs"
                  onClick={() => setSelectedCluster(c.clusterId)}
                >
                  {c.clusterLabel} ({c.count})
                </Badge>
              ))}
            </div>
          )}

          {/* Candidate list */}
          {candidateLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : candidateError ? (
            <ErrorRetry message={candidateError} onRetry={fetchCandidates} />
          ) : candidates.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="暂无候选问题"
              description="点击「采集问题」从各平台收集内容，然后「蒸馏生成候选」"
            />
          ) : (
            <div className="space-y-3">
              {candidates.map(c => (
                <Card key={c.id} className="hover:border-primary/20 transition-colors">
                  <CardContent className="py-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant="outline" className="text-xs shrink-0">
                            {c.clusterLabel}
                          </Badge>
                          <Badge className={`text-xs shrink-0 ${
                            c.hotScore >= 70 ? 'bg-[#EF4444]' : c.hotScore >= 40 ? 'bg-[#F59E0B]' : 'bg-[#3B82F6]'
                          }`}>
                            🔥 {c.hotScore}
                          </Badge>
                        </div>
                        <p className="font-medium mb-2 line-clamp-2">{c.question}</p>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                          <span>频次 {c.frequencyScore}/40</span>
                          <span>互动 {c.engagementScore}/25</span>
                          <span>相关 {c.relevanceScore}/20</span>
                          <span>新鲜 {c.freshnessScore}/15</span>
                          <span>· {c.sourceCount} 来源</span>
                          <span>· {new Date(c.createdAt).toLocaleDateString('zh-CN')}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          className="gap-1 bg-[#00FF88] hover:bg-[#00CC6A]"
                          disabled={selectingId === c.id}
                          onClick={() => handleSelectCandidate(c.id)}
                        >
                          <Send className="w-3 h-3" />
                          {selectingId === c.id ? '生成中...' : '选题生成'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => handleDismissCandidate(c.id)}
                        >
                          <X className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
