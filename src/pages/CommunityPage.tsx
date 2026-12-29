import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { COMMUNITY_TABS, SORT_OPTIONS, TIME_FILTERS, CATEGORY_COLORS, type CommunityPost, type TrendingTopic, type ActiveUserEntry } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { AuthorLine, StatsLine, ListItemCard, SkeletonCard, EmptyState, ErrorRetry } from '@/components/common'
import { ContentMenu } from '@/components/content/ContentMenu'
import { useContentList } from '@/hooks/useContentList'
import { Users, Search, Plus, HelpCircle, Lightbulb, Share2, Star, TrendingUp, Clock, Hash, Flame } from 'lucide-react'
import { BrushRevealHeading } from '@/animations'
import { ModuleRecommendBar } from '@/components/agent/ModuleRecommendBar'
import { AIFloatingButton } from '@/components/ai/AIFloatingButton'

const TAB_ICONS: Record<string, typeof HelpCircle> = {
  experience: Lightbulb,
  knowledge: Share2,
  question: HelpCircle,
}

export function CommunityPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const { items: posts, loading, error, search, setSearch, sort, setSort, time, setTime, category: type, setCategory: setType, refetch } = useContentList<CommunityPost>({ baseUrl: '/api/community' })
  const [trending, setTrending] = useState<TrendingTopic[]>([])
  const [activeUsers, setActiveUsers] = useState<ActiveUserEntry[]>([])
  const [latestPosts, setLatestPosts] = useState<CommunityPost[]>([])

  useEffect(() => {
    Promise.all([
      fetch('/api/trending').then(r => r.json()),
      fetch('/api/leaderboard/active').then(r => r.json()),
      fetch('/api/community?sort=newest&time=all').then(r => r.json()),
    ]).then(([trendingData, activeData, latestData]) => {
      setTrending(trendingData)
      setActiveUsers(activeData)
      setLatestPosts(latestData.slice(0, 5))
    }).catch(() => {})
  }, [])

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <BrushRevealHeading as="h1" className="text-3xl font-bold font-heading flex items-center gap-2">
            <span className="tech-tag">社</span>
            社区
          </BrushRevealHeading>
          <p className="text-sm text-muted-foreground mt-1 ml-9">交流学习经验，分享知识，互相帮助</p>
        </div>
        {user && (
          <Button onClick={() => navigate('/upload/community')} className="gap-2 shrink-0">
            <Plus className="w-4 h-4" />
            发布帖子
          </Button>
        )}
      </div>

      <ModuleRecommendBar module="community" />

      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="搜索帖子..." value={search} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)} className="pl-9 bg-card/95 backdrop-blur-sm border border-border/50" />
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

      <Tabs value={type} onValueChange={setType} className="mb-6">
        <TabsList variant="line" className="bg-transparent gap-0.5">
          <TabsTrigger value="all" className="text-xs">全部</TabsTrigger>
          {COMMUNITY_TABS.map(tab => (
            <TabsTrigger key={tab.value} value={tab.value} className="text-xs gap-1">
              {(() => { const Icon = TAB_ICONS[tab.value]; return <Icon className="w-3 h-3" /> })()}
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main content - Posts */}
        <div className="lg:col-span-2">
          {loading ? (
            <SkeletonCard count={4} />
          ) : error && posts.length === 0 ? (
            <ErrorRetry message={error} onRetry={refetch} />
          ) : posts.length === 0 ? (
            <EmptyState icon={Users} title="暂无帖子" description="来发布第一条帖子吧"
              action={user ? <Button onClick={() => navigate('/upload/community')} className="gap-2"><Plus className="w-4 h-4" />发布帖子</Button> : undefined}
            />
          ) : (
            <div className="space-y-4">
              {posts.map((post, i) => (
                <ListItemCard key={post.id} onClick={() => navigate(`/community/${post.id}`)} delay={i * 60}>
                  <div className="relative">
                    <div className="absolute top-0 right-0 z-10">
                      <ContentMenu
                        contentId={post.id}
                        authorId={post.author.id}
                        contentType="community"
                        onDeleted={() => refetch()}
                      />
                    </div>
                    <div className="flex items-center gap-2 mb-2 pr-8">
                      <Badge variant="secondary" className={`text-xs font-normal gap-1 border ${CATEGORY_COLORS[post.type] || 'bg-primary/8 text-primary'}`}>
                        {(() => { const Icon = TAB_ICONS[post.type]; return Icon ? <Icon className="w-2.5 h-2.5" /> : null })()}
                        {COMMUNITY_TABS.find(t => t.value === post.type)?.label || post.type}
                      </Badge>
                      {post.featured && (
                        <Badge className="text-xs font-normal gap-1 bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/25">
                          <Star className="w-2.5 h-2.5" />精华
                        </Badge>
                      )}
                      {post.isAnswer && <Badge variant="default" className="text-xs font-normal">最佳回答</Badge>}
                    </div>
                  </div>
                  <CardTitle className="text-lg group-hover:text-primary transition-colors">{post.title}</CardTitle>
                  <CardDescription className="line-clamp-2 leading-relaxed indent-[2em]">{post.content.replace(/<[^>]*>/g, '')}</CardDescription>
                  <CardContent className="p-5 pt-0">
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <AuthorLine author={post.author} date={post.createdAt} />
                      <StatsLine likes={post.likesCount} comments={post.commentsCount} views={post.viewsCount} />
                    </div>
                  </CardContent>
                </ListItemCard>
              ))}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          {/* Hot Topics */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2 font-heading">
                <Flame className="w-4 h-4 text-[#F59E0B]" />
                信息热度
              </CardTitle>
              <CardDescription className="text-xs">最近被讨论最多的关键词</CardDescription>
            </CardHeader>
            <CardContent className="space-y-0">
              {trending.slice(0, 8).map((t, i) => (
                <div key={t.topic} className="flex items-center justify-between py-2 border-b border-border/30 last:border-0">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold w-4 ${
                      i < 3 ? 'text-[#F59E0B]' : 'text-muted-foreground'
                    }`}>{i + 1}</span>
                    <Hash className="w-3 h-3 text-muted-foreground/65" />
                    <span className="text-sm">{t.topic}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">{t.mentionCount} 次</span>
                    {t.trending === 'up' && <TrendingUp className="w-3 h-3 text-[#00FF88]" />}
                    {t.trending === 'down' && <TrendingUp className="w-3 h-3 text-[#D4765A] rotate-180" />}
                    {t.trending === 'stable' && <span className="w-3 h-3 flex items-center justify-center text-muted-foreground text-xs">—</span>}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Active Users Leaderboard */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2 font-heading">
                <Star className="w-4 h-4 text-[#F59E0B]" />
                最近活跃
              </CardTitle>
              <CardDescription className="text-xs">发帖最多的活跃用户</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {activeUsers.slice(0, 6).map((entry, i) => (
                <div key={entry.user.id} className="flex items-center gap-3 py-1">
                  <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    i === 0 ? 'bg-[#F59E0B] text-white' :
                    i === 1 ? 'bg-slate-400 text-white' :
                    i === 2 ? 'bg-[#B45309] text-white' :
                    'bg-secondary text-muted-foreground'
                  }`}>{i + 1}</span>
                  <Avatar className="h-7 w-7 shrink-0">
                    <AvatarImage src={entry.user.avatar} />
                    <AvatarFallback className="text-xs bg-secondary text-secondary-foreground">
                      {entry.user.username.slice(0, 2)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{entry.user.username}</p>
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0">{entry.postCount} 帖</span>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Latest Posts */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2 font-heading">
                <Clock className="w-4 h-4 text-[#00E5FF]" />
                最新发表
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-0">
              {latestPosts.slice(0, 5).map(post => (
                <div
                  key={post.id}
                  className="py-2 border-b border-border/30 last:border-0 cursor-pointer hover:text-primary transition-colors"
                  onClick={() => navigate(`/community/${post.id}`)}
                >
                  <p className="text-sm line-clamp-2 leading-snug">{post.title}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Link to={`/users/${post.author.id}`} className="text-xs text-muted-foreground hover:text-primary hover:underline" onClick={(e: React.MouseEvent) => e.stopPropagation()}>{post.author.username}</Link>
                    <span className="text-xs text-border">·</span>
                    <span className="text-xs text-muted-foreground">{new Date(post.createdAt).toLocaleDateString('zh-CN')}</span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
      <AIFloatingButton module="community" />
    </div>
  )
}
