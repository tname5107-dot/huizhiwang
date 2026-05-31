import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { COMMUNITY_TABS, SORT_OPTIONS, TIME_FILTERS, type CommunityPost, type TrendingTopic, type ActiveUserEntry } from '@/types'
import { useCommunityStore } from '@/store/knowledgeStore'
import { useAuthStore } from '@/store/authStore'
import { AuthorLine, StatsLine, ListItemCard, SkeletonCard, EmptyState, ErrorRetry } from '@/components/common'
import { Users, Search, Plus, HelpCircle, Lightbulb, Share2, Star, TrendingUp, Clock, Hash, Flame } from 'lucide-react'

const TAB_ICONS: Record<string, typeof HelpCircle> = {
  experience: Lightbulb,
  knowledge: Share2,
  question: HelpCircle,
}

export function CommunityPage() {
  const { posts, setPosts, loading, setLoading } = useCommunityStore()
  const { user } = useAuthStore()
  const [type, setType] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('newest')
  const [time, setTime] = useState('all')
  const [trending, setTrending] = useState<TrendingTopic[]>([])
  const [activeUsers, setActiveUsers] = useState<ActiveUserEntry[]>([])
  const [latestPosts, setLatestPosts] = useState<CommunityPost[]>([])
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  const fetchData = useCallback(() => {
    setLoading(true)
    setError(null)
    const params = new URLSearchParams()
    if (type !== 'all') params.set('type', type)
    if (search) params.set('search', search)
    params.set('sort', sort)
    params.set('time', time)
    Promise.all([
      fetch(`/api/community?${params}`).then(r => r.json()),
      fetch('/api/trending').then(r => r.json()),
      fetch('/api/leaderboard/active').then(r => r.json()),
      fetch('/api/community?sort=newest&time=all').then(r => r.json()),
    ]).then(([allPosts, trendingData, activeData, latestData]) => {
      setPosts(allPosts)
      setTrending(trendingData)
      setActiveUsers(activeData)
      setLatestPosts(latestData.slice(0, 5))
    }).catch(err => {
      console.error('Failed to load community page:', err)
      setError('加载失败，请稍后重试')
    }).finally(() => {
      setLoading(false)
    })
  }, [type, search, sort, time, setPosts, setLoading])

  useEffect(() => { fetchData() }, [fetchData])

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold font-[family-name:var(--font-heading)] flex items-center gap-2">
            <Users className="w-7 h-7 text-primary" />
            社区
          </h1>
          <p className="text-sm text-muted-foreground mt-1 ml-9">交流学习经验，分享知识，互相帮助</p>
        </div>
        {user && (
          <Button onClick={() => navigate('/upload/community')} className="gap-2 shrink-0">
            <Plus className="w-4 h-4" />
            发布帖子
          </Button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="搜索帖子..." value={search} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)} className="pl-9 bg-secondary/30 border-0" />
        </div>
        <div className="flex gap-2">
          <Select value={sort} onValueChange={(v: string | null) => setSort(v ?? 'newest')}>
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
        </div>
      </div>

      <Tabs value={type} onValueChange={setType} className="mb-6">
        <TabsList className="bg-secondary/50">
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
            <ErrorRetry message={error} onRetry={fetchData} />
          ) : posts.length === 0 ? (
            <EmptyState icon={Users} title="暂无帖子" description="来发布第一条帖子吧"
              action={user ? <Button onClick={() => navigate('/upload/community')} className="gap-2"><Plus className="w-4 h-4" />发布帖子</Button> : undefined}
            />
          ) : (
            <div className="space-y-4">
              {posts.map((post, i) => (
                <ListItemCard key={post.id} onClick={() => navigate(`/community/${post.id}`)} delay={i * 60}>
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="secondary" className="text-[10px] font-normal bg-primary/8 text-primary gap-1">
                      {(() => { const Icon = TAB_ICONS[post.type]; return Icon ? <Icon className="w-2.5 h-2.5" /> : null })()}
                      {COMMUNITY_TABS.find(t => t.value === post.type)?.label || post.type}
                    </Badge>
                    {post.featured && (
                      <Badge className="text-[10px] font-normal gap-1 bg-amber-500/15 text-amber-600 border-amber-500/20">
                        <Star className="w-2.5 h-2.5" />精华
                      </Badge>
                    )}
                    {post.isAnswer && <Badge variant="default" className="text-[10px] font-normal">最佳回答</Badge>}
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
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2 font-[family-name:var(--font-heading)]">
                <Flame className="w-4 h-4 text-orange-500" />
                信息热度
              </CardTitle>
              <CardDescription className="text-xs">最近被讨论最多的关键词</CardDescription>
            </CardHeader>
            <CardContent className="space-y-0">
              {trending.slice(0, 8).map((t, i) => (
                <div key={t.topic} className="flex items-center justify-between py-2 border-b border-border/30 last:border-0">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold w-4 ${
                      i < 3 ? 'text-orange-500' : 'text-muted-foreground'
                    }`}>{i + 1}</span>
                    <Hash className="w-3 h-3 text-muted-foreground/50" />
                    <span className="text-sm">{t.topic}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-muted-foreground">{t.mentionCount} 次</span>
                    {t.trending === 'up' && <TrendingUp className="w-3 h-3 text-green-500" />}
                    {t.trending === 'down' && <TrendingUp className="w-3 h-3 text-red-400 rotate-180" />}
                    {t.trending === 'stable' && <span className="w-3 h-3 flex items-center justify-center text-muted-foreground text-[10px]">—</span>}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Active Users Leaderboard */}
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2 font-[family-name:var(--font-heading)]">
                <Star className="w-4 h-4 text-amber-500" />
                最近活跃
              </CardTitle>
              <CardDescription className="text-xs">发帖最多的活跃用户</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {activeUsers.slice(0, 6).map((entry, i) => (
                <div key={entry.user.id} className="flex items-center gap-3 py-1">
                  <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                    i === 0 ? 'bg-amber-500 text-white' :
                    i === 1 ? 'bg-slate-400 text-white' :
                    i === 2 ? 'bg-amber-700 text-white' :
                    'bg-secondary text-muted-foreground'
                  }`}>{i + 1}</span>
                  <Avatar className="h-7 w-7 shrink-0">
                    <AvatarFallback className="text-[10px] bg-secondary text-secondary-foreground">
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
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2 font-[family-name:var(--font-heading)]">
                <Clock className="w-4 h-4 text-blue-500" />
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
                    <span className="text-[10px] text-muted-foreground">{post.author.username}</span>
                    <span className="text-[10px] text-border">·</span>
                    <span className="text-[10px] text-muted-foreground">{new Date(post.createdAt).toLocaleDateString('zh-CN')}</span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
