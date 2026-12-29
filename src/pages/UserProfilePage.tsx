import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuthStore } from '@/store/authStore'
import { MessageCircle, MoreHorizontal, ShieldBan, VolumeX } from 'lucide-react'
import { FollowButton } from '@/components/user/FollowButton'
import { FollowListDialog } from '@/components/user/FollowListDialog'
import type { User } from '@/types'

interface ProfileData {
  user: User
  knowledge: Array<{ id: string; title: string; status: string; educationLevel?: string; subject?: string; likesCount: number; commentsCount: number; createdAt: string }>
  posts: Array<{ id: string; title: string; status: string; type?: string; likesCount: number; commentsCount: number; createdAt: string }>
}

export function UserProfilePage() {
  const { id } = useParams<{ id: string }>()
  const { user: me } = useAuthStore()
  const [data, setData] = useState<ProfileData | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('knowledge')
  const [followDialog, setFollowDialog] = useState<{ open: boolean; mode: 'followers' | 'following' }>({ open: false, mode: 'followers' })
  const [isFollowedByMe, setIsFollowedByMe] = useState(false)
  const [isBlocked, setIsBlocked] = useState(false)
  const [isMuted, setIsMuted] = useState(false)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/users/${id}`)
      .then(r => { if (!r.ok) throw new Error('Not found'); return r.json() })
      .then(d => {
        setData(d)
        setIsFollowedByMe(d.user.isFollowedByMe || false)
      })
      .catch(() => setData(null))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-40 bg-muted animate-pulse rounded-xl" />
        <div className="h-8 bg-muted animate-pulse rounded w-48" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="text-center py-20">
        <p className="text-muted-foreground text-lg">用户不存在</p>
        <Link to="/" className="text-primary hover:underline mt-2 inline-block">返回首页</Link>
      </div>
    )
  }

  const { user, knowledge, posts } = data
  const isSelf = me?.id === user.id

  return (
    <div>
      {/* Banner */}
      <div className="h-40 bg-gradient-to-br from-primary/20 via-accent/10 to-secondary/20 rounded-xl" />

      <div className="px-4 sm:px-6">
        {/* Avatar + Name */}
        <div className="flex items-end gap-4 -mt-12 mb-4">
          <div className="w-24 h-24 rounded-full bg-primary/10 border-4 border-background flex items-center justify-center text-2xl font-bold text-primary shrink-0 overflow-hidden">
            {user.avatar ? (
              <img src={user.avatar} alt={user.username} className="w-full h-full object-cover" />
            ) : (
              user.username.slice(0, 2).toUpperCase()
            )}
          </div>
          <div className="flex-1 min-w-0 pb-1">
            <h1 className="text-2xl font-bold font-heading">{user.username}</h1>
            <p className="text-sm text-muted-foreground">{user.bio || '这个人很懒，什么都没写'}</p>
          </div>
          {!isSelf && (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 text-sm">
                <button
                  className="hover:text-primary transition-colors"
                  onClick={() => setFollowDialog({ open: true, mode: 'following' })}
                >
                  <span className="font-semibold">{user.followingCount ?? 0}</span>
                  <span className="text-muted-foreground ml-0.5">关注</span>
                </button>
                <span className="text-border mx-1">|</span>
                <button
                  className="hover:text-primary transition-colors"
                  onClick={() => setFollowDialog({ open: true, mode: 'followers' })}
                >
                  <span className="font-semibold">{user.followerCount ?? 0}</span>
                  <span className="text-muted-foreground ml-0.5">粉丝</span>
                </button>
              </div>
              <FollowButton userId={user.id} isFollowing={isFollowedByMe} onToggle={setIsFollowedByMe} size="sm" />
              <Link to={`/messages/${user.id}`}>
                <Button size="sm" variant="outline" className="gap-1">
                  <MessageCircle className="w-4 h-4" />
                </Button>
              </Link>
              <DropdownMenu>
                <DropdownMenuTrigger>
                  <Button size="sm" variant="ghost" className="px-1.5">
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    className="gap-2 cursor-pointer"
                    onClick={async () => {
                      const m = isBlocked ? 'DELETE' : 'POST'
                      await fetch(`/api/users/${user.id}/block`, { method: m })
                      setIsBlocked(!isBlocked)
                    }}
                  >
                    <ShieldBan className="w-4 h-4" />
                    {isBlocked ? '取消屏蔽' : '屏蔽'}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="gap-2 cursor-pointer"
                    onClick={async () => {
                      const m = isMuted ? 'DELETE' : 'POST'
                      await fetch(`/api/users/${user.id}/mute`, { method: m })
                      setIsMuted(!isMuted)
                    }}
                  >
                    <VolumeX className="w-4 h-4" />
                    {isMuted ? '取消静音' : '静音'}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
          {isSelf && (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 text-sm">
                <button
                  className="hover:text-primary transition-colors"
                  onClick={() => setFollowDialog({ open: true, mode: 'following' })}
                >
                  <span className="font-semibold">{user.followingCount ?? 0}</span>
                  <span className="text-muted-foreground ml-0.5">关注</span>
                </button>
                <span className="text-border mx-1">|</span>
                <button
                  className="hover:text-primary transition-colors"
                  onClick={() => setFollowDialog({ open: true, mode: 'followers' })}
                >
                  <span className="font-semibold">{user.followerCount ?? 0}</span>
                  <span className="text-muted-foreground ml-0.5">粉丝</span>
                </button>
              </div>
              <Link to="/settings">
                <Button size="sm" variant="outline">编辑资料</Button>
              </Link>
            </div>
          )}
        </div>

        {/* Self-intro */}
        {user.selfIntro && (
          <p className="text-sm text-muted-foreground mb-3 leading-relaxed">{user.selfIntro}</p>
        )}

        {/* Skills */}
        {user.goodAt && user.goodAt.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {user.goodAt.map(skill => (
              <Badge key={skill} variant="secondary" className="text-xs font-normal">{skill}</Badge>
            ))}
          </div>
        )}
      </div>

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab} className="mt-4">
        <TabsList className="bg-secondary/50">
          <TabsTrigger value="knowledge" className="text-sm">知识</TabsTrigger>
          <TabsTrigger value="posts" className="text-sm">帖子</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Content */}
      <div className="mt-4 space-y-3">
        {tab === 'knowledge' && (knowledge.length === 0 ? (
          <p className="text-center text-muted-foreground py-12">暂无知识内容</p>
        ) : knowledge.map(item => (
          <Link key={item.id} to={`/zhizhiwu/${item.id}`}>
            <Card className="card-hover ">
              <CardContent className="p-4">
                <h3 className="font-medium mb-1">{item.title}</h3>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  {item.educationLevel && (
                    <Badge variant="secondary" className="text-xs font-normal">{item.educationLevel}</Badge>
                  )}
                  {item.subject && (
                    <Badge variant="secondary" className="text-xs font-normal">{item.subject}</Badge>
                  )}
                  {item.status !== 'published' && (
                    <Badge variant="outline" className="text-xs font-normal text-[#F59E0B] border-[#F59E0B]/30">
                      {item.status}
                    </Badge>
                  )}
                  <span>{item.likesCount ?? 0} 赞</span>
                  <span>{item.commentsCount ?? 0} 评论</span>
                  <span>{new Date(item.createdAt).toLocaleDateString('zh-CN')}</span>
                </div>
              </CardContent>
            </Card>
          </Link>
        )))}
        {tab === 'posts' && (posts.length === 0 ? (
          <p className="text-center text-muted-foreground py-12">暂无帖子</p>
        ) : posts.map(item => (
          <Link key={item.id} to={`/${item.type === 'collaboration' ? 'collaboration' : 'community'}/${item.id}`}>
            <Card className="card-hover ">
              <CardContent className="p-4">
                <h3 className="font-medium mb-1">{item.title}</h3>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <Badge variant="secondary" className="text-xs font-normal">
                    {item.type === 'collaboration' ? '协作' : '社区'}
                  </Badge>
                  {item.status !== 'published' && (
                    <Badge variant="outline" className="text-xs font-normal text-[#F59E0B] border-[#F59E0B]/30">
                      {item.status}
                    </Badge>
                  )}
                  <span>{item.likesCount ?? 0} 赞</span>
                  <span>{item.commentsCount ?? 0} 评论</span>
                </div>
              </CardContent>
            </Card>
          </Link>
        )))}
      </div>

      <FollowListDialog
        open={followDialog.open}
        onClose={() => setFollowDialog({ ...followDialog, open: false })}
        userId={user.id}
        mode={followDialog.mode}
      />
    </div>
  )
}
