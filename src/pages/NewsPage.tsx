import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { NEWS_CATEGORIES, SORT_OPTIONS, TIME_FILTERS, CATEGORY_COLORS, type NewsItem } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { AuthorLine, StatsLine, ListItemCard, SkeletonCard, EmptyState, ErrorRetry } from '@/components/common'
import { ContentMenu } from '@/components/content/ContentMenu'
import { useContentList } from '@/hooks/useContentList'
import { Newspaper, Search, Plus, Star, TrendingUp, GraduationCap, Calendar, Building2, Scale, FileText } from 'lucide-react'
import { BrushRevealHeading } from '@/animations'
import { ModuleRecommendBar } from '@/components/agent/ModuleRecommendBar'
import { AIFloatingButton } from '@/components/ai/AIFloatingButton'

const CATEGORY_ICONS: Record<string, typeof Newspaper> = {
  academic: GraduationCap,
  conference: Calendar,
  industry: Building2,
  policy: Scale,
  exam: FileText,
}

export function NewsPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const { items, loading, error, search, setSearch, sort, setSort, time, setTime, category, setCategory, refetch } = useContentList<NewsItem>({ baseUrl: '/api/news', categoryKey: 'category' })
  const [featuredItems, setFeaturedItems] = useState<NewsItem[]>([])

  useEffect(() => {
    fetch('/api/news?sort=hotness&time=all')
      .then(r => r.json())
      .then(data => setFeaturedItems(data.filter((n: NewsItem) => n.featured).slice(0, 3)))
      .catch(() => {})
  }, [])

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <BrushRevealHeading as="h1" className="text-3xl font-bold font-heading flex items-center gap-2">
            <span className="tech-tag">讯</span>
            资讯
          </BrushRevealHeading>
          <p className="text-sm text-muted-foreground mt-1 ml-9">学术文献、会议通知、行业动态、政策解读、考试资讯一站获取</p>
        </div>
        {user && (
          <Button onClick={() => navigate('/upload/news')} className="gap-2 shrink-0">
            <Plus className="w-4 h-4" />
            发布资讯
          </Button>
        )}
      </div>

      <ModuleRecommendBar module="news" />

      <div className="flex flex-col sm:flex-row gap-4 mb-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="搜索资讯..." value={search} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)} className="pl-9 bg-card/95 backdrop-blur-sm border border-border/50" />
        </div>
        <div className="flex gap-2">
          <Select value={sort} onValueChange={(v: string | null) => setSort(v ?? 'newest')}>
            <SelectTrigger size="sm" className="bg-card/90 backdrop-blur-sm border border-border/40 gap-1 text-xs h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={time} onValueChange={(v: string | null) => setTime(v ?? 'all')}>
            <SelectTrigger size="sm" className="bg-card/90 backdrop-blur-sm border border-border/40 gap-1 text-xs h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIME_FILTERS.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Tabs value={category} onValueChange={setCategory} className="mb-6">
        <TabsList variant="line" className="bg-transparent gap-0.5 flex-wrap h-auto">
          <TabsTrigger value="all" className="text-xs">全部</TabsTrigger>
          {NEWS_CATEGORIES.map(cat => (
            <TabsTrigger key={cat.value} value={cat.value} className="text-xs gap-1">
              {(() => { const Icon = CATEGORY_ICONS[cat.value]; return <Icon className="w-3 h-3" /> })()}
              {cat.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main content */}
        <div className="lg:col-span-2">
          {loading ? (
            <SkeletonCard count={5} />
          ) : error && items.length === 0 ? (
            <ErrorRetry message={error} onRetry={refetch} />
          ) : items.length === 0 ? (
            <EmptyState icon={Newspaper} title="暂无资讯" description="换个分类试试" />
          ) : (
            <div className="space-y-4">
              {items.map((item, i) => (
                <ListItemCard key={item.id} onClick={() => navigate(`/news/${item.id}`)} delay={i * 60}>
                  <div className="relative">
                    <div className="absolute top-0 right-0 z-10">
                      <ContentMenu
                        contentId={item.id}
                        authorId={item.author.id}
                        contentType="news"
                        onDeleted={() => refetch()}
                      />
                    </div>
                    <div className="flex items-center gap-2 mb-2 pr-8">
                      <Badge variant="secondary" className={`text-xs font-normal gap-1 border ${CATEGORY_COLORS[item.category] || 'bg-primary/8 text-primary'}`}>
                        {(() => { const Icon = CATEGORY_ICONS[item.category]; return Icon ? <Icon className="w-2.5 h-2.5" /> : null })()}
                        {NEWS_CATEGORIES.find(c => c.value === item.category)?.label}
                      </Badge>
                      <Badge variant="outline" className="text-xs font-normal">{item.source}</Badge>
                      {item.featured && (
                        <Badge className="text-xs font-normal gap-1 bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/25">
                          <Star className="w-2.5 h-2.5" />精华
                        </Badge>
                      )}
                    </div>
                  </div>
                  <CardTitle className="text-lg group-hover:text-primary transition-colors">{item.title}</CardTitle>
                  <CardDescription className="line-clamp-2 leading-relaxed indent-[2em]">{item.summary}</CardDescription>
                  <CardContent className="p-5 pt-0">
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <AuthorLine author={item.author} date={item.createdAt} />
                      <StatsLine likes={item.likesCount} comments={item.commentsCount} views={item.viewsCount} />
                    </div>
                  </CardContent>
                </ListItemCard>
              ))}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          {/* Featured News */}
          {featuredItems.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2 font-heading">
                  <Star className="w-4 h-4 text-[#F59E0B]" />
                  精华资讯
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-0">
                {featuredItems.map(item => (
                  <div
                    key={item.id}
                    className="py-2.5 border-b border-border/30 last:border-0 cursor-pointer hover:text-primary transition-colors"
                    onClick={() => navigate(`/news/${item.id}`)}
                  >
                    <Badge variant="secondary" className={`text-xs font-normal mb-1 border ${CATEGORY_COLORS[item.category] || 'bg-primary/8 text-primary'}`}>
                      {NEWS_CATEGORIES.find(c => c.value === item.category)?.label}
                    </Badge>
                    <p className="text-sm line-clamp-2 leading-snug">{item.title}</p>
                    <p className="text-xs text-muted-foreground mt-1">{item.source} · {item.viewsCount} 浏览</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Hot News */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2 font-heading">
                <TrendingUp className="w-4 h-4 text-[#00E5FF]" />
                热门资讯
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-0">
              {items.filter(i => i.hotness > 100).sort((a, b) => b.hotness - a.hotness).slice(0, 5).map((item, i) => (
                <div
                  key={item.id}
                  className="flex items-center gap-2 py-2 border-b border-border/30 last:border-0 cursor-pointer hover:text-primary transition-colors"
                  onClick={() => navigate(`/news/${item.id}`)}
                >
                  <span className={`text-xs font-bold w-4 shrink-0 ${i < 3 ? 'text-[#F59E0B]' : 'text-muted-foreground'}`}>{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm line-clamp-2 leading-snug">{item.title}</p>
                  </div>
                </div>
              ))}
              {items.filter(i => i.hotness > 100).length === 0 && (
                <p className="text-xs text-muted-foreground py-4 text-center">暂无热门资讯</p>
              )}
            </CardContent>
          </Card>

          {/* Source Categories */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold font-heading">资讯分类</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {NEWS_CATEGORIES.map(cat => (
                <div
                  key={cat.value}
                  className="flex items-center gap-2 py-1.5 px-2 rounded-lg cursor-pointer hover:bg-secondary/30 transition-colors"
                  onClick={() => setCategory(cat.value)}
                >
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${CATEGORY_COLORS[cat.value] || 'bg-primary/8'}`}>
                    {(() => { const Icon = CATEGORY_ICONS[cat.value]; return <Icon className="w-3.5 h-3.5" /> })()}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{cat.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {cat.value === 'academic' && '前沿学术研究'}
                      {cat.value === 'conference' && '学术会议与征稿'}
                      {cat.value === 'industry' && '教育产业动态'}
                      {cat.value === 'policy' && '教育政策文件'}
                      {cat.value === 'exam' && '考试相关资讯'}
                    </p>
                  </div>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {items.filter(n => n.category === cat.value).length} 篇
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
      <AIFloatingButton module="news" />
    </div>
  )
}
