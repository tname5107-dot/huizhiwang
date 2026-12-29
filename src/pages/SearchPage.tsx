import { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { CardContent, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { AuthorLine, StatsLine, ListItemCard, SkeletonCard, EmptyState, ErrorRetry } from '@/components/common'
import { Search, BookOpen, Newspaper, Users, Handshake } from 'lucide-react'

const TYPE_CONFIG: Record<string, { label: string; icon: typeof Search }> = {
  knowledge: { label: '知无涯', icon: BookOpen },
  news: { label: '资讯', icon: Newspaper },
  community: { label: '社区', icon: Users },
  collaboration: { label: '协作', icon: Handshake },
}

const TYPE_PATH: Record<string, string> = {
  knowledge: 'zhizhiwu',
  community: 'community',
  collaboration: 'collaboration',
  news: 'news',
}

interface SearchResult {
  id: string
  contentType: string
  title: string
  summary: string
  content: string
  likesCount: number
  commentsCount: number
  viewsCount: number
  createdAt: string
  author: { id: string; username: string; avatar: string }
}

const PAGE_SIZE = 20

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const q = searchParams.get('q') || ''
  const activeType = searchParams.get('type') || 'all'

  const [searchText, setSearchText] = useState(q)
  const [items, setItems] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  const doSearch = useCallback(async (query: string, type: string, pageNum: number, append: boolean) => {
    if (!query.trim()) {
      setItems([])
      setTotalPages(1)
      return
    }
    const params = new URLSearchParams({ q: query, limit: String(PAGE_SIZE), page: String(pageNum) })
    if (type !== 'all') params.set('type', type)

    try {
      const res = await fetch(`/api/search?${params}`)
      const data = await res.json()
      if (append) {
        setItems(prev => [...prev, ...data.items])
      } else {
        setItems(data.items)
      }
      setTotalPages(data.totalPages)
      setPage(data.page)
    } catch (err) {
      if (!append) setError('加载失败，请稍后重试')
    }
  }, [])

  useEffect(() => {
    setSearchText(q)
    setLoading(true)
    setError(null)
    doSearch(q, activeType, 1, false).finally(() => setLoading(false))
  }, [q, activeType, doSearch])

  const handleSearch = () => {
    const trimmed = searchText.trim()
    if (!trimmed) return
    const params = new URLSearchParams({ q: trimmed })
    if (activeType !== 'all') params.set('type', activeType)
    setSearchParams(params)
  }

  const handleTypeChange = (type: string) => {
    const params = new URLSearchParams(searchParams)
    if (type === 'all') {
      params.delete('type')
    } else {
      params.set('type', type)
    }
    setSearchParams(params)
  }

  const handleLoadMore = async () => {
    setLoadingMore(true)
    await doSearch(q, activeType, page + 1, true)
    setLoadingMore(false)
  }

  return (
    <div>
      <h1 className="text-3xl font-bold font-heading flex items-center gap-2 mb-6">
        <Search className="w-7 h-7 text-primary" />
        全站搜索
      </h1>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="搜索全站内容..."
          value={searchText}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchText(e.target.value)}
          onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter') handleSearch() }}
          className="pl-9 bg-card/95 backdrop-blur-sm border border-border/50"
        />
      </div>

      <Tabs value={activeType} onValueChange={handleTypeChange} className="mb-6">
        <TabsList className="bg-card/80 backdrop-blur-sm gap-1 p-1">
          <TabsTrigger value="all" className="text-xs">全部</TabsTrigger>
          {Object.entries(TYPE_CONFIG).map(([key, cfg]) => (
            <TabsTrigger key={key} value={key} className="text-xs gap-1">
              <cfg.icon className="w-3 h-3" />
              {cfg.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {loading ? (
        <SkeletonCard count={5} />
      ) : error && items.length === 0 ? (
        <ErrorRetry message={error} onRetry={() => { setError(null); setLoading(true); doSearch(q, activeType, 1, false).finally(() => setLoading(false)) }} />
      ) : !q.trim() ? (
        <EmptyState icon={Search} title="输入关键词开始搜索" description="搜索知无涯、资讯、社区、协作中的内容" className="py-16 max-w-md mx-auto bg-card/90 backdrop-blur-sm border border-border/40 rounded-2xl" />
      ) : items.length === 0 ? (
        <EmptyState icon={Search} title="未找到相关结果" description="换个关键词试试" />
      ) : (
        <>
          <p className="text-sm text-muted-foreground mb-3">
            找到 {items.length} 条结果{activeType !== 'all' && `（仅${TYPE_CONFIG[activeType]?.label}）`}
          </p>
          <div className="space-y-4">
            {items.map((item, i) => {
              const cfg = TYPE_CONFIG[item.contentType] || { label: item.contentType, icon: Search }
              return (
                <ListItemCard key={item.id} onClick={() => navigate(`/${TYPE_PATH[item.contentType] || item.contentType}/${item.id}`)} delay={i * 60}>
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="secondary" className="text-xs font-normal bg-primary/8 text-primary gap-1">
                      <cfg.icon className="w-2.5 h-2.5" />
                      {cfg.label}
                    </Badge>
                  </div>
                  <CardTitle className="text-lg group-hover:text-primary transition-colors">{item.title}</CardTitle>
                  <CardDescription className="line-clamp-2 leading-relaxed indent-[2em]">{item.summary || item.content}</CardDescription>
                  <CardContent className="p-5 pt-0">
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <AuthorLine author={item.author} date={item.createdAt} />
                      <StatsLine likes={item.likesCount} comments={item.commentsCount} views={item.viewsCount} />
                    </div>
                  </CardContent>
                </ListItemCard>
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
