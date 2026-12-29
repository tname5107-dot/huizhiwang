import { useCallback, useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  BarChart3, Eye, Users, UserPlus, ClipboardCheck, RefreshCw, Loader2, Target,
} from 'lucide-react'

interface DailyPoint {
  date: string
  visitors: number
  views: number
  new_users: number
  learners: number
  attempts: number
}

interface Totals {
  visitors: number
  views: number
  new_users: number
  total_users: number
  learners: number
  attempts: number
  answers: number
  correct_answers: number
  accuracy: number | null
}

interface SourceRow { source: string; visitors: number; views: number; logged_visitors: number }
interface PageRow { path: string; visitors: number; views: number }
interface DeviceRow { device: string; visitors: number }
interface WeakKp { id: string; title: string; code: string; stage: string; answers: number; correct: number; accuracy: number | null }
interface HardQuestion { id: string; stem: string; type: string; difficulty: number; answers: number; correct: number; accuracy: number | null }

interface Overview {
  range: number
  totals: Totals
  daily: DailyPoint[]
  sources: SourceRow[]
  pages: PageRow[]
  devices: DeviceRow[]
  weakKps: WeakKp[]
  hardQuestions: HardQuestion[]
}

const PATH_LABELS: Record<string, string> = {
  '/': '首页',
  '/learn': '化学学习台',
  '/materials': '专题资料',
  '/streak': '打卡',
  '/zhizhiwu': '知无涯',
  '/community': '社区',
  '/collaboration': '协作',
  '/news': '资讯',
  '/login': '登录页',
  '/register': '注册页',
}

function pathLabel(p: string): string {
  if (PATH_LABELS[p]) return PATH_LABELS[p]
  if (p.startsWith('/learn/')) return '学习台 · 章节'
  if (p.startsWith('/zhizhiwu/')) return '知无涯 · 详情'
  if (p.startsWith('/community/')) return '社区 · 详情'
  return p
}

const DEVICE_LABELS: Record<string, string> = { mobile: '手机', tablet: '平板', desktop: '电脑', other: '其他' }
const STAGE_LABELS: Record<string, string> = { junior: '初中', senior: '高中', college: '大学' }
const TYPE_LABELS: Record<string, string> = {
  single: '单选', multi: '多选', fill: '填空', judge: '判断', calc: '计算',
  structure: '结构', mechanism: '机理', experiment: '实验',
}

const RANGES = [
  { days: 7, label: '近 7 天' },
  { days: 30, label: '近 30 天' },
  { days: 90, label: '近 90 天' },
]

export function AnalyticsPage() {
  const [days, setDays] = useState(7)
  const [data, setData] = useState<Overview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    fetch(`/api/admin/analytics/overview?days=${days}`)
      .then(async (r) => {
        if (!r.ok) throw new Error(r.status === 403 ? '需要管理员权限' : '加载失败')
        return r.json()
      })
      .then((d: Overview) => setData(d))
      .catch((e: Error) => setError(e.message || '加载失败'))
      .finally(() => setLoading(false))
  }, [days])

  useEffect(() => { load() }, [load])

  const t = data?.totals

  return (
    <div>
      <div className="flex items-start justify-between mb-6 gap-4">
        <div>
          <h1 className="text-2xl font-bold font-heading flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-primary" />
            数据看板
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            访客、注册、练习情况和学生最薄弱的知识点，用来判断网站现在怎么样
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex rounded-lg border border-border p-0.5 bg-card">
            {RANGES.map((r) => (
              <button
                key={r.days}
                onClick={() => setDays(r.days)}
                className={`px-3 py-1.5 text-xs rounded-md transition-colors ${
                  days === r.days ? 'bg-primary text-primary-foreground font-medium' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={load} disabled={loading} className="gap-1.5">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            刷新
          </Button>
        </div>
      </div>

      {error && (
        <Card className="border-destructive/40 mb-6">
          <CardContent className="py-4 text-sm text-destructive">{error}</CardContent>
        </Card>
      )}

      {!data && loading ? (
        <div className="py-20 flex items-center justify-center text-muted-foreground gap-2">
          <Loader2 className="w-5 h-5 animate-spin" /> 正在加载数据…
        </div>
      ) : data && t ? (
        <div className="space-y-6">
          {t.visitors === 0 && t.attempts === 0 && t.new_users === 0 && (
            <Card className="border-primary/30 bg-primary/5">
              <CardContent className="py-4 text-sm text-foreground/80">
                这段时间还没有埋点数据。去访问任意前台页面（首页、学习台等），过一会儿刷新这里就能看到记录。
                之前的历史访问不会回溯统计。
              </CardContent>
            </Card>
          )}

          {/* KPI */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <Kpi icon={Users} label="访客数" value={t.visitors} hint={`累计注册 ${t.total_users}`} />
            <Kpi icon={Eye} label="浏览量" value={t.views} hint="页面打开次数" />
            <Kpi icon={UserPlus} label="新注册" value={t.new_users} hint="区间内注册用户" />
            <Kpi icon={ClipboardCheck} label="参与练习人数" value={t.learners} hint={`共 ${t.attempts} 次练习`} />
            <Kpi
              icon={Target}
              label="题目正确率"
              value={t.accuracy == null ? '—' : `${t.accuracy}%`}
              hint={t.answers ? `${t.correct_answers}/${t.answers} 题答对` : '暂无作答'}
            />
          </div>

          {/* 趋势 */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">每日趋势</CardTitle>
              <CardDescription className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-chart-1 inline-block" />访客数</span>
                <span className="inline-flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-chart-3 inline-block" />新注册</span>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TrendChart daily={data.daily} />
            </CardContent>
          </Card>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* 来源渠道 */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">来源渠道</CardTitle>
                <CardDescription>
                  在链接后加 <code className="text-xs">?utm_source=小红书</code> 或 <code className="text-xs">?src=朋友圈</code>，这里就会分开统计
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {data.sources.length === 0 ? (
                  <Empty text="暂无访客来源数据" />
                ) : (
                  data.sources.map((s) => {
                    const max = Math.max(...data.sources.map((x) => x.visitors), 1)
                    return (
                      <div key={s.source} className="flex items-center gap-3 text-sm">
                        <span className="w-24 truncate shrink-0" title={s.source}>{s.source}</span>
                        <div className="flex-1 h-5 rounded bg-secondary overflow-hidden">
                          <div className="h-full rounded bg-chart-1/80" style={{ width: `${Math.max(3, (s.visitors / max) * 100)}%` }} />
                        </div>
                        <span className="w-20 text-right text-muted-foreground tabular-nums shrink-0">{s.visitors} 人</span>
                      </div>
                    )
                  })
                )}
              </CardContent>
            </Card>

            {/* 设备分布 */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">设备分布</CardTitle>
                <CardDescription>看学生更多用手机还是电脑访问，决定优先适配哪端</CardDescription>
              </CardHeader>
              <CardContent>
                {data.devices.length === 0 ? (
                  <Empty text="暂无设备数据" />
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {data.devices.map((d) => (
                      <div key={d.device} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm">
                        <span className="text-muted-foreground">{DEVICE_LABELS[d.device] ?? d.device}</span>
                        <span className="font-semibold tabular-nums">{d.visitors}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* 热门页面 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">热门页面</CardTitle>
              <CardDescription>访客最常打开哪些页面</CardDescription>
            </CardHeader>
            <CardContent>
              {data.pages.length === 0 ? <Empty text="暂无页面浏览数据" /> : (
                <div className="divide-y divide-border">
                  {data.pages.map((p) => (
                    <div key={p.path} className="flex items-center justify-between py-2 text-sm">
                      <div className="min-w-0">
                        <span className="font-medium">{pathLabel(p.path)}</span>
                        <span className="ml-2 text-xs text-muted-foreground font-mono">{p.path}</span>
                      </div>
                      <div className="flex items-center gap-4 text-muted-foreground tabular-nums shrink-0">
                        <span>{p.visitors} 人</span>
                        <span className="w-16 text-right">{p.views} 次浏览</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* 最弱知识点 */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">正确率最低的知识点</CardTitle>
                <CardDescription>至少 3 次作答才上榜——哪章最差，就是家教最该讲的地方</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.weakKps.length === 0 ? <Empty text="答题数据还不够（每个知识点至少 3 次作答）" /> : (
                  data.weakKps.map((k) => (
                    <div key={k.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 shrink-0">
                            {STAGE_LABELS[k.stage] ?? k.stage}
                          </Badge>
                          <span className="truncate">{k.title}</span>
                        </div>
                        <span className={`text-xs tabular-nums shrink-0 ${accText(k.accuracy)}`}>
                          {k.accuracy}%（{k.correct}/{k.answers}）
                        </span>
                      </div>
                      <AccuracyBar value={k.accuracy ?? 0} />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* 最难题 */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">错得最多的题目</CardTitle>
                <CardDescription>至少 3 次作答才上榜——可优先用来做试听课选题</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.hardQuestions.length === 0 ? <Empty text="答题数据还不够（每题至少 3 次作答）" /> : (
                  data.hardQuestions.map((q, i) => (
                    <div key={q.id} className="flex items-start gap-3 text-sm">
                      <span className="mt-0.5 text-xs text-muted-foreground w-4 shrink-0 tabular-nums">{i + 1}.</span>
                      <div className="flex-1 min-w-0">
                        <p className="line-clamp-2 text-foreground/90 leading-snug">{q.stem}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {TYPE_LABELS[q.type] ?? q.type} · 难度 {q.difficulty} · 正确率{' '}
                          <span className={accText(q.accuracy)}>{q.accuracy}%</span>（{q.correct}/{q.answers}）
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function Kpi({ icon: Icon, label, value, hint }: { icon: typeof Users; label: string; value: number | string; hint?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Icon className="w-3.5 h-3.5" />
          {label}
        </div>
        <div className="mt-2 text-2xl font-bold font-heading tabular-nums">{value}</div>
        {hint && <div className="mt-1 text-[11px] text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  )
}

function Empty({ text }: { text: string }) {
  return <div className="py-6 text-center text-sm text-muted-foreground">{text}</div>
}

function accText(a: number | null): string {
  if (a == null) return 'text-muted-foreground'
  if (a < 50) return 'text-destructive font-medium'
  if (a < 80) return 'text-[var(--chart-3)] font-medium'
  return 'text-chart-1 font-medium'
}

function AccuracyBar({ value }: { value: number }) {
  const color = value < 50 ? 'bg-destructive' : value < 80 ? 'bg-chart-3' : 'bg-chart-1'
  return (
    <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
    </div>
  )
}

function TrendChart({ daily }: { daily: DailyPoint[] }) {
  if (daily.length === 0) return <Empty text="暂无趋势数据" />
  const max = Math.max(1, ...daily.map((d) => Math.max(d.visitors, d.new_users)))
  const labelStep = daily.length > 45 ? 15 : daily.length > 14 ? 5 : 1

  return (
    <div>
      <div className="flex items-end gap-1.5 h-44">
        {daily.map((d, i) => (
          <div key={d.date} className="flex-1 min-w-0 h-full flex flex-col justify-end items-center gap-1.5">
            <div className="w-full h-full flex items-end justify-center gap-[3px]">
              {([['visitors', 'bg-chart-1', '访客'] as const, ['new_users', 'bg-chart-3', '新注册'] as const]).map(([key, cls, name]) => (
                <div
                  key={key}
                  title={`${d.date} · ${name} ${d[key]}${key === 'visitors' ? ` · 浏览 ${d.views}` : ''}`}
                  className={`w-[38%] max-w-[12px] rounded-t-sm ${cls} transition-opacity hover:opacity-80`}
                  style={{
                    height: d[key] ? `${Math.max(2, (d[key] / max) * 100)}%` : '2px',
                    opacity: d[key] ? 1 : 0.15,
                  }}
                />
              ))}
            </div>
            <span className={`text-[10px] text-muted-foreground tabular-nums ${i % labelStep === 0 || i === daily.length - 1 ? '' : 'invisible'}`}>
              {d.date.slice(5).replace('-', '/')}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
