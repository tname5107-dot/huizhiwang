import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { EDUCATION_LEVELS, SORT_OPTIONS, TIME_FILTERS, type KnowledgeItem } from '@/types'
import { Pagination } from '@/components/ui/pagination'
import { AuthorLine, StatsLine, GridCard, SkeletonCard, ErrorRetry } from '@/components/common'
import { CopyrightSection } from '@/components/content/CopyrightSection'
import { ContactSection } from '@/components/content/ContactSection'
import { useFetch } from '@/hooks/useFetch'
import { BookOpen, ArrowRight, TrendingUp, Sparkles, Star } from 'lucide-react'

interface KnowledgeResponse {
  items?: KnowledgeItem[]
  total?: number
  limit?: number
}

export function HomePage() {
  const [activeTab, setActiveTab] = useState('all')
  const [sort, setSort] = useState('hotness')
  const [time, setTime] = useState('all')
  const [page, setPage] = useState(1)
  const navigate = useNavigate()

  const url = useMemo(() => {
    const params = new URLSearchParams()
    if (activeTab !== 'all') params.set('level', activeTab)
    params.set('sort', sort)
    params.set('time', time)
    params.set('page', String(page))
    params.set('limit', '9')
    return `/api/knowledge?${params}`
  }, [activeTab, sort, time, page])

  const { data, loading, error, refetch } = useFetch<KnowledgeResponse>(url)

  const items: KnowledgeItem[] = data?.items ?? (Array.isArray(data) ? data as unknown as KnowledgeItem[] : [])
  const totalPages = Math.ceil((data?.total || 0) / (data?.limit || 9))

  useEffect(() => { setPage(1) }, [activeTab, sort, time])

  return (
    <div>
      {/* Hero */}
      <section className="relative text-center py-16 md:py-24 mb-8 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent pointer-events-none" />
        <div className="absolute top-10 left-1/4 w-64 h-64 bg-primary/3 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-48 h-48 bg-accent/3 rounded-full blur-3xl pointer-events-none" />

        <div className="relative">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/8 text-primary text-xs font-medium mb-6">
            <Sparkles className="w-3 h-3" />
            知识共享社区
          </div>

          <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-4 font-[family-name:var(--font-heading)]">
            <span className="bg-gradient-to-r from-primary via-primary/80 to-accent bg-clip-text text-transparent">汇知网</span> · 让知识自由流动
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-xl mx-auto mb-10 leading-relaxed">
            一个开放、温暖的知识分享平台。在这里，每个人都可以是学习者，也可以是分享者。
          </p>

          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <Button size="lg" onClick={() => navigate('/zhizhiwu')} className="gap-2 text-base h-11 px-6">
              <BookOpen className="w-4 h-4" />
              探索知无涯
              <ArrowRight className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="lg" onClick={() => navigate('/upload')} className="gap-2 text-base h-11 px-6">
              分享你的知识
            </Button>
          </div>

          {/* Stats */}
          <div className="flex justify-center gap-8 md:gap-12 mt-12">
            {[
              { value: '1,200+', label: '知识条目' },
              { value: '5,000+', label: '社区成员' },
              { value: '30,000+', label: '互动次数' },
            ].map(stat => (
              <div key={stat.label} className="text-center">
                <div className="text-2xl md:text-3xl font-bold text-foreground">{stat.value}</div>
                <div className="text-xs md:text-sm text-muted-foreground mt-1">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Knowledge Feed */}
      <section>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-semibold flex items-center gap-2 font-[family-name:var(--font-heading)]">
              <TrendingUp className="w-5 h-5 text-primary" />
              热门知识
            </h2>
            <p className="text-sm text-muted-foreground mt-1">发现社区中最受欢迎的知识分享</p>
          </div>
          <div className="flex items-center gap-2">
            <Select value={sort} onValueChange={(v: string | null) => setSort(v ?? 'hotness')}>
              <SelectTrigger size="sm" className="bg-secondary/30 border-0 gap-1 text-xs h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={time} onValueChange={(v: string | null) => setTime(v ?? 'all')}>
              <SelectTrigger size="sm" className="bg-secondary/30 border-0 gap-1 text-xs h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIME_FILTERS.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="bg-secondary/50">
                <TabsTrigger value="all" className="text-xs">全部</TabsTrigger>
                {EDUCATION_LEVELS.map(c => (
                  <TabsTrigger key={c.value} value={c.value} className="text-xs">{c.label}</TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
        </div>

        {loading ? (
          <SkeletonCard count={6} variant="grid" />
        ) : error && items.length === 0 ? (
          <ErrorRetry message={error} onRetry={refetch} />
        ) : (
          <>
            <KnowledgeGrid items={items.slice(0, 9)} />
            <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
          </>
        )}
      </section>

      <CopyrightSection />

      <ContactSection />
    </div>
  )
}

function KnowledgeGrid({ items }: { items: KnowledgeItem[] }) {
  const navigate = useNavigate()

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {items.map((item, i) => (
        <GridCard
          key={item.id}
          cover={item.cover}
          title={item.title}
          description={item.summary}
          delay={i * 80}
          onClick={() => navigate(`/zhizhiwu/${item.id}`)}
        >
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="secondary" className="text-[10px] font-normal bg-primary/8 text-primary">
              {EDUCATION_LEVELS.find(l => l.value === item.educationLevel)?.label} · {item.subject}
            </Badge>
            {item.type === 'file' && (
              <Badge variant="outline" className="text-[10px] font-normal">文件</Badge>
            )}
            {item.featured && (
              <Badge className="text-[10px] font-normal gap-1 bg-amber-500/15 text-amber-600 border-amber-500/20">
                <Star className="w-2.5 h-2.5" />精华
              </Badge>
            )}
          </div>
          <GridCard.Footer>
            <AuthorLine author={item.author} />
            <StatsLine likes={item.likesCount} comments={item.commentsCount} />
          </GridCard.Footer>
        </GridCard>
      ))}
    </div>
  )
}
