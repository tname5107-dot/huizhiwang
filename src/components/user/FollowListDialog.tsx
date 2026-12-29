"use client"

import { useState, useEffect, useCallback } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Loader2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { FollowButton } from './FollowButton'
import type { FollowUser } from '@/types'

interface FollowListDialogProps {
  open: boolean
  onClose: () => void
  userId: string
  mode: 'followers' | 'following'
}

export function FollowListDialog({ open, onClose, userId, mode }: FollowListDialogProps) {
  const [users, setUsers] = useState<FollowUser[]>([])
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const navigate = useNavigate()

  const fetchData = useCallback(async (pg: number) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/users/${userId}/${mode}?page=${pg}&limit=20`)
      const data = await res.json()
      if (pg === 1) {
        setUsers(data.items || [])
      } else {
        setUsers(prev => [...prev, ...(data.items || [])])
      }
      setHasMore(data.items?.length === data.limit)
      setPage(pg)
    } catch {
      // silent
    } finally {
      setLoading(false)
    }
  }, [userId, mode])

  useEffect(() => {
    if (open) {
      setUsers([])
      setPage(1)
      fetchData(1)
    }
  }, [open, fetchData])

  const title = mode === 'followers' ? '粉丝' : '关注'

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="max-w-sm max-h-[70vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="font-heading">{title}</DialogTitle>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto space-y-1 -mx-1">
          {users.length === 0 && !loading && (
            <p className="text-center text-sm text-muted-foreground py-8">暂无{title}</p>
          )}
          {users.map(u => (
            <div key={u.id} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-secondary/30 transition-colors">
              <Avatar
                className="h-9 w-9 cursor-pointer shrink-0"
                onClick={() => { onClose(); navigate(`/users/${u.id}`) }}
              >
                <AvatarImage src={u.avatar} />
                <AvatarFallback className="text-xs bg-primary/10 text-primary">{u.username.slice(0, 1)}</AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0 cursor-pointer" onClick={() => { onClose(); navigate(`/users/${u.id}`) }}>
                <p className="text-sm font-medium truncate">{u.username}</p>
                <p className="text-xs text-muted-foreground truncate">{u.bio || ''}</p>
              </div>
              {u.isFollowedByMe !== undefined && (
                <FollowButton userId={u.id} isFollowing={u.isFollowedByMe} size="sm" />
              )}
            </div>
          ))}
          {loading && (
            <div className="flex justify-center py-4">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          )}
          {hasMore && !loading && (
            <button
              className="w-full text-center py-2 text-xs text-primary hover:text-primary/80"
              onClick={() => fetchData(page + 1)}
            >
              加载更多
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
