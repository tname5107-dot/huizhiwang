import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuthStore } from '@/store/authStore'
import { ErrorRetry } from '@/components/common'
import { useFetch } from '@/hooks/useFetch'
import type { Conversation } from '@/types'
import { MessageCircle, UserPlus, Search, Users, UserX, Clock } from 'lucide-react'

interface FriendUser {
  id: string
  username: string
  avatar: string
  bio: string
}

interface FriendRequestRow {
  id: string
  fromId: string
  toId: string
  status: string
  createdAt: string
  fromUsername?: string
  fromAvatar?: string
}

export function MessagesPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [tab, setTab] = useState('conversations')

  // Conversations
  const { data, loading, error, refetch } = useFetch<Conversation[]>(user ? '/api/messages' : null)
  const conversations = data ?? []

  // Friends
  const [friends, setFriends] = useState<FriendUser[]>([])
  const [friendsLoading, setFriendsLoading] = useState(true)
  const [friendsError, setFriendsError] = useState<string | null>(null)

  // Friend requests
  const [requests, setRequests] = useState<FriendRequestRow[]>([])
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  // Add friend / search
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<FriendUser[]>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [sentRequests, setSentRequests] = useState<Set<string>>(new Set())
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!user) navigate('/login')
  }, [user, navigate])

  const fetchFriends = useCallback(() => {
    fetch('/api/friends')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) {
          setFriends(data.map((item: any) => ({
            id: item.friendUserId,
            username: item.username || '',
            avatar: item.avatar || '',
            bio: item.bio || '',
          })))
        }
      })
      .catch(err => console.error('Failed to fetch friends:', err))
  }, [user])

  const fetchRequests = useCallback(() => {
    fetch('/api/friends/requests')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) {
          setRequests(data.map((item: any) => ({
            id: item.id,
            fromId: item.fromId,
            toId: item.toId,
            status: item.status,
            createdAt: item.createdAt,
            fromUsername: item.fromUsername || '',
            fromAvatar: item.fromAvatar || '',
          })))
        }
      })
      .catch(err => console.error('Failed to fetch requests:', err))
  }, [])

  useEffect(() => {
    if (!user) return
    setFriendsLoading(true)
    setFriendsError(null)
    Promise.all([fetchFriends(), fetchRequests()])
      .catch(err => { console.error('Failed to load friends data:', err); setFriendsError('加载失败，请稍后重试') })
      .finally(() => setFriendsLoading(false))
  }, [user, fetchFriends, fetchRequests])

  // Debounced user search for "add friend" tab
  useEffect(() => {
    if (tab !== 'add') return
    if (!searchQuery.trim() || searchQuery.trim().length < 1) {
      setSearchResults([])
      return
    }
    if (searchTimer.current) clearTimeout(searchTimer.current)
    searchTimer.current = setTimeout(async () => {
      setSearchLoading(true)
      try {
        const res = await fetch(`/api/users?search=${encodeURIComponent(searchQuery.trim())}`)
        const data = await res.json()
        const friendIds = new Set(friends.map(f => f.id))
        setSearchResults((Array.isArray(data) ? data : []).filter(
          (u: FriendUser) => u.id !== user?.id && !friendIds.has(u.id)
        ))
      } catch { setSearchResults([]) }
      setSearchLoading(false)
    }, 300)
    return () => { if (searchTimer.current) clearTimeout(searchTimer.current) }
  }, [searchQuery, friends, user, tab])

  const startChat = (targetUser: { id: string }) => {
    navigate(`/messages/${targetUser.id}`)
  }

  const handleUnfriend = async (friendId: string) => {
    if (actionLoading) return
    const prevFriends = friends
    setFriends(prev => prev.filter(f => f.id !== friendId))
    setActionLoading(friendId)
    try {
      await fetch(`/api/friends/${friendId}`, { method: 'DELETE' })
    } catch {
      setFriends(prevFriends)
    }
    setActionLoading(null)
  }

  const handleAccept = async (requestId: string) => {
    if (actionLoading) return
    setActionLoading(requestId)
    try {
      await fetch(`/api/friends/request/${requestId}/accept`, { method: 'POST' })
      setRequests(prev => prev.filter(r => r.id !== requestId))
      fetchFriends()
    } catch (err) { console.error('Failed to accept:', err) }
    setActionLoading(null)
  }

  const handleReject = async (requestId: string) => {
    if (actionLoading) return
    setActionLoading(requestId)
    try {
      await fetch(`/api/friends/request/${requestId}/reject`, { method: 'POST' })
      setRequests(prev => prev.filter(r => r.id !== requestId))
    } catch (err) { console.error('Failed to reject:', err) }
    setActionLoading(null)
  }

  const handleSendRequest = async (toId: string) => {
    if (actionLoading) return
    setActionLoading(toId)
    try {
      await fetch('/api/friends/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toId }),
      })
      setSentRequests(prev => new Set(prev).add(toId))
    } catch (err) { console.error('Failed to send request:', err) }
    setActionLoading(null)
  }

  if (!user) return null

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-6 font-heading flex items-center gap-2">
        <MessageCircle className="w-6 h-6 text-primary" />
        私信
      </h1>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-secondary/50 mb-6 w-full">
          <TabsTrigger value="conversations" className="flex-1 gap-1.5">
            <MessageCircle className="w-3.5 h-3.5" />会话
          </TabsTrigger>
          <TabsTrigger value="friends" className="flex-1 gap-1.5">
            <Users className="w-3.5 h-3.5" />好友
          </TabsTrigger>
          <TabsTrigger value="requests" className="flex-1 gap-1.5">
            <Clock className="w-3.5 h-3.5" />好友请求{requests.length > 0 ? ` (${requests.length})` : ''}
          </TabsTrigger>
          <TabsTrigger value="add" className="flex-1 gap-1.5">
            <UserPlus className="w-3.5 h-3.5" />添加好友
          </TabsTrigger>
        </TabsList>

        {/* 会话 */}
        {tab === 'conversations' && (
          loading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Card key={i} className="animate-pulse ">
                  <CardContent className="p-4 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-muted" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-4 bg-muted rounded w-24" />
                      <div className="h-3 bg-muted rounded w-40" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : error && conversations.length === 0 ? (
            <ErrorRetry message={error} onRetry={refetch} />
          ) : conversations.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <MessageCircle className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" />
              <p>暂无会话</p>
              <p className="text-sm mt-1">去社区找到感兴趣的人，开始对话吧</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => setTab('add')}>
                <UserPlus className="w-3.5 h-3.5 mr-1.5" />添加好友
              </Button>
            </div>
          ) : (
            <div className="space-y-1">
              {conversations.map(conv => (
                <Card
                  key={conv.userId}
                  className="hover:bg-secondary/20 transition-colors cursor-pointer"
                  onClick={() => startChat(conv.user)}
                >
                  <CardContent className="p-4 flex items-center gap-3">
                    <Avatar className="h-10 w-10 shrink-0">
                      <AvatarImage src={conv.user.avatar} />
                      <AvatarFallback className="text-sm bg-primary/10 text-primary font-medium">{conv.user.username.slice(0, 2)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">{conv.user.username}</span>
                        <span className="text-xs text-muted-foreground">
                          {conv.lastMessage?.createdAt ? new Date(conv.lastMessage.createdAt).toLocaleDateString('zh-CN') : ''}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate mt-0.5">{conv.lastMessage?.content || ''}</p>
                    </div>
                    {conv.unreadCount > 0 && (
                      <Badge className="h-5 w-5 flex items-center justify-center p-0 text-xs rounded-full shrink-0">
                        {conv.unreadCount}
                      </Badge>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )
        )}

        {/* 好友 */}
        {tab === 'friends' && (
          friendsLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Card key={i} className="animate-pulse ">
                  <CardContent className="p-4 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-muted" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-4 bg-muted rounded w-24" />
                      <div className="h-3 bg-muted rounded w-40" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : friendsError ? (
            <ErrorRetry message={friendsError} onRetry={() => { setFriendsError(null); setFriendsLoading(true); Promise.all([fetchFriends(), fetchRequests()]).catch(() => setFriendsError('加载失败')).finally(() => setFriendsLoading(false)) }} />
          ) : friends.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Users className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-sm">还没有好友</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => setTab('add')}>去添加好友</Button>
            </div>
          ) : (
            <div className="space-y-3">
              {friends.map((friend, i) => (
                <Card key={friend.id} className="card-hover animate-fade-in-up" style={{ animationDelay: `${i * 60}ms` }}>
                  <CardContent className="p-4 flex items-center gap-3">
                    <Link to={`/users/${friend.id}`}>
                      <Avatar className="h-10 w-10 hover:opacity-80 transition-opacity">
                        <AvatarImage src={friend.avatar} />
                        <AvatarFallback className="text-sm bg-primary/10 text-primary font-medium">
                          {friend.username.slice(0, 2)}
                        </AvatarFallback>
                      </Avatar>
                    </Link>
                    <div className="flex-1 min-w-0">
                      <Link to={`/users/${friend.id}`} className="hover:underline">
                        <p className="text-sm font-medium">{friend.username}</p>
                      </Link>
                      <p className="text-xs text-muted-foreground truncate">{friend.bio}</p>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => startChat(friend)}>
                      发消息
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={actionLoading !== null}
                      onClick={() => handleUnfriend(friend.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <UserX className="w-4 h-4" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )
        )}

        {/* 好友请求 */}
        {tab === 'requests' && (
          friendsLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, i) => (
                <Card key={i} className="animate-pulse ">
                  <CardContent className="p-4 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-muted" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-4 bg-muted rounded w-24" />
                      <div className="h-3 bg-muted rounded w-40" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : requests.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Clock className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-sm">没有待处理的好友请求</p>
            </div>
          ) : (
            <div className="space-y-3">
              {requests.map((req, i) => (
                <Card key={req.id} className="card-hover animate-fade-in-up" style={{ animationDelay: `${i * 60}ms` }}>
                  <CardContent className="p-4 flex items-center gap-3">
                    <Link to={`/users/${req.fromId}`}>
                      <Avatar className="h-10 w-10 hover:opacity-80 transition-opacity">
                        <AvatarImage src={req.fromAvatar || ''} />
                        <AvatarFallback className="text-sm bg-primary/10 text-primary font-medium">
                          {(req.fromUsername || '未知').slice(0, 2)}
                        </AvatarFallback>
                      </Avatar>
                    </Link>
                    <div className="flex-1 min-w-0">
                      <Link to={`/users/${req.fromId}`} className="hover:underline">
                        <p className="text-sm font-medium">{req.fromUsername || '未知用户'}</p>
                      </Link>
                      <p className="text-xs text-muted-foreground">{new Date(req.createdAt).toLocaleDateString('zh-CN')}</p>
                    </div>
                    <Button
                      variant="default"
                      size="sm"
                      disabled={actionLoading !== null}
                      onClick={() => handleAccept(req.id)}
                    >
                      {actionLoading === req.id ? '处理中...' : '接受'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={actionLoading !== null}
                      onClick={() => handleReject(req.id)}
                    >
                      拒绝
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )
        )}

        {/* 添加好友 */}
        {tab === 'add' && (
          <div>
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="搜索用户..."
                value={searchQuery}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
                className="pl-9 bg-card/95 backdrop-blur-sm border border-border/50"
              />
            </div>

            {searchLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Card key={i} className="animate-pulse ">
                    <CardContent className="p-4 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-muted" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-4 bg-muted rounded w-24" />
                        <div className="h-3 bg-muted rounded w-40" />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : searchResults.length > 0 ? (
              <div className="space-y-3">
                {searchResults.map((u, i) => (
                  <Card key={u.id} className="card-hover animate-fade-in-up" style={{ animationDelay: `${i * 60}ms` }}>
                    <CardContent className="p-4 flex items-center gap-3">
                      <Link to={`/users/${u.id}`}>
                        <Avatar className="h-10 w-10 hover:opacity-80 transition-opacity">
                          <AvatarImage src={u.avatar} />
                          <AvatarFallback className="text-sm bg-primary/10 text-primary font-medium">
                            {u.username.slice(0, 2)}
                          </AvatarFallback>
                        </Avatar>
                      </Link>
                      <div className="flex-1 min-w-0">
                        <Link to={`/users/${u.id}`} className="hover:underline">
                          <p className="text-sm font-medium">{u.username}</p>
                        </Link>
                        <p className="text-xs text-muted-foreground truncate">{u.bio}</p>
                      </div>
                      {sentRequests.has(u.id) ? (
                        <Badge variant="secondary" className="text-xs font-normal">已发送请求</Badge>
                      ) : (
                        <div className="flex items-center gap-2">
                          <Button variant="outline" size="sm" onClick={() => startChat(u)}>
                            发消息
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={actionLoading !== null}
                            onClick={() => handleSendRequest(u.id)}
                          >
                            {actionLoading === u.id ? '发送中...' : '添加好友'}
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-16 text-muted-foreground">
                <Search className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" />
                <p className="text-sm">{searchQuery.trim() ? '没有找到匹配的用户' : '输入用户名搜索用户'}</p>
              </div>
            )}
          </div>
        )}
      </Tabs>
    </div>
  )
}
