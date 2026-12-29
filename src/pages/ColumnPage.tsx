import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SORT_OPTIONS, TIME_FILTERS, type ColumnArticle } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { AuthorLine, StatsLine, ListItemCard, SkeletonCard, EmptyState, ErrorRetry } from '@/components/common'
import { useContentList } from '@/hooks/useContentList'
import { Search, BookOpen } from 'lucide-react'
import { BrushRevealHeading } from '@/animations'

export function ColumnPage() {
  const { user } = useAuthStore()
  const { items, loading, error, search, setSearch, sort, setSort, time, setTime } = useContentList<ColumnArticle>({ baseUrl: '/api/column' })

  return (
    <div>
      <div className="mb-6">
        <BrushRevealHeading as="h1" className="text-3xl font-bold font-heading flex items-center gap-2">
          <span className="tech-tag">专</span>
          专栏
        </BrushRevealHeading>
        <p className="text-sm text-muted-foreground mt-1 ml-9">
          AI 辅助生成的高质量学习解答，经人工审核后发布
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="搜索专栏文章..."
            value={search}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
            className="pl-9 bg-card/95 backdrop-blur-sm border border-border/50"
          />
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

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : error ? (
        <ErrorRetry message={error} onRetry={() => window.location.reload()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="暂无专栏文章"
          description="管理员正在准备精彩内容，敬请期待"
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map(item => (
            <Link key={item.id} to={`/column/${item.id}`}>
              <ListItemCard className="h-full hover:border-primary/30 transition-colors cursor-pointer">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-lg line-clamp-2">{item.title}</CardTitle>
                    {item.hotScore != null && (
                      <Badge variant="secondary" className="shrink-0 text-xs">
                        🔥 {item.hotScore}
                      </Badge>
                    )}
                  </div>
                  {item.sourceQuestion && (
                    <CardDescription className="line-clamp-2 text-xs italic">
                      原问题：{item.sourceQuestion}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <AuthorLine author={item.author} />
                    <StatsLine
                      likes={item.likesCount}
                      comments={item.commentsCount}
                      views={item.viewsCount}
                    />
                  </div>
                </CardContent>
              </ListItemCard>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
