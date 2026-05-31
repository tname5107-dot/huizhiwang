import { useState, useEffect, useCallback, useDeferredValue } from 'react'
import { useNavigate } from 'react-router-dom'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EDUCATION_LEVELS } from '@/types'
import { useKnowledgeStore } from '@/store/knowledgeStore'
import { ErrorRetry } from '@/components/common'
import { Search, FileText, Bookmark } from 'lucide-react'

export function KnowledgePage() {
  const { items, setItems, loading, setLoading } = useKnowledgeStore()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [error, setError] = useState<string | null>(null)
  const deferredSearch = useDeferredValue(search)
  const navigate = useNavigate()

  const fetchData = useCallback(() => {
    setLoading(true)
    setError(null)
    const params = new URLSearchParams()
    if (category !== 'all') params.set('category', category)
    if (deferredSearch) params.set('search', deferredSearch)
    fetch(`/api/knowledge?${params}`)
      .then(r => r.json())
      .then(data => { setItems(data); setLoading(false) })
      .catch(err => { console.error('Failed to load knowledge:', err); setError('加载失败，请稍后重试'); setLoading(false) })
  }, [category, deferredSearch, setItems, setLoading])

  useEffect(() => { fetchData() }, [fetchData])

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold mb-1 font-[family-name:var(--font-heading)]">知识库</h1>
        <p className="text-sm text-muted-foreground">探索社区中所有知识分享</p>
      </div>

      {/* Search + Filter bar */}
      <div className="flex flex-col sm:flex-row gap-4 mb-8">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="搜索知识标题、标签..."
            value={search}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
            className="pl-9 bg-secondary/30 border-0"
          />
        </div>
        <Tabs value={category} onValueChange={setCategory}>
          <TabsList className="bg-secondary/50">
            <TabsTrigger value="all">全部</TabsTrigger>
            {EDUCATION_LEVELS.map(c => (
              <TabsTrigger key={c.value} value={c.value}>{c.label}</TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {/* Results */}
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} className="animate-pulse border-0 shadow-sm">
              <CardHeader className="space-y-2 p-5">
                <div className="h-3 bg-muted rounded-full w-16" />
                <div className="h-5 bg-muted rounded w-2/3" />
                <div className="h-3 bg-muted rounded w-full" />
              </CardHeader>
            </Card>
          ))}
        </div>
      ) : error ? (
        <ErrorRetry message={error} onRetry={fetchData} />
      ) : items.length === 0 ? (
        <div className="text-center py-24">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-secondary/50 mb-4">
            <Search className="w-7 h-7 text-muted-foreground/50" />
          </div>
          <p className="text-lg font-medium text-foreground mb-1">没有找到相关知识</p>
          <p className="text-sm text-muted-foreground">试试其他关键词或分类</p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item, i) => (
            <Card
              key={item.id}
              className="card-hover cursor-pointer border-0 shadow-sm animate-fade-in-up group"
              style={{ animationDelay: `${i * 60}ms` }}
              onClick={() => navigate(`/zhizhiwu/${item.id}`)}
            >
              <CardHeader className="p-5 pb-3">
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="secondary" className="text-[10px] font-normal bg-primary/8 text-primary">
                    {EDUCATION_LEVELS.find(l => l.value === item.educationLevel)?.label} · {item.subject}
                  </Badge>
                  {item.type === 'file' && (
                    <Badge variant="outline" className="text-[10px] font-normal gap-1">
                      <FileText className="w-2.5 h-2.5" />
                      文件
                    </Badge>
                  )}
                </div>
                <CardTitle className="text-lg group-hover:text-primary transition-colors">
                  {item.title}
                </CardTitle>
                <CardDescription className="line-clamp-2 leading-relaxed indent-[2em]">
                  {item.summary}
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5 pt-0">
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Avatar className="h-5 w-5">
                      <AvatarFallback className="text-[10px] bg-secondary text-secondary-foreground">
                        {item.author.username.slice(0, 1)}
                      </AvatarFallback>
                    </Avatar>
                    <span>{item.author.username}</span>
                    <span className="text-border">·</span>
                    <span>{new Date(item.createdAt).toLocaleDateString('zh-CN')}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span>{item.likesCount} 赞</span>
                    <span>{item.commentsCount} 评论</span>
                    <span className="flex items-center gap-1">
                      <Bookmark className="w-3 h-3" />
                      {item.bookmarksCount}
                    </span>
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
