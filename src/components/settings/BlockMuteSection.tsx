import { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import type { BlockedUser, MutedUser } from '@/types'
import { X } from 'lucide-react'

export function BlockMuteSection() {
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([])
  const [mutedUsers, setMutedUsers] = useState<MutedUser[]>([])

  useEffect(() => {
    fetch('/api/settings/blocks').then(r => r.json()).then(setBlockedUsers).catch(() => {})
    fetch('/api/settings/mutes').then(r => r.json()).then(setMutedUsers).catch(() => {})
  }, [])

  const handleUnblock = async (blockedId: string) => {
    await fetch(`/api/users/${blockedId}/block`, { method: 'DELETE' })
    setBlockedUsers(prev => prev.filter(b => b.id !== blockedId))
  }

  const handleUnmute = async (mutedId: string) => {
    await fetch(`/api/users/${mutedId}/mute`, { method: 'DELETE' })
    setMutedUsers(prev => prev.filter(m => m.id !== mutedId))
  }

  return (
    <div className="mb-8">
      <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-3">屏蔽管理</h3>
      <Card>
        <CardContent className="p-5">
          {blockedUsers.length === 0 ? (
            <p className="text-sm text-muted-foreground">未屏蔽任何用户</p>
          ) : (
            <div className="space-y-3">
              {blockedUsers.map(b => (
                <div key={b.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-xs font-medium">
                      {b.username.slice(0, 1)}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{b.username}</p>
                      <p className="text-xs text-muted-foreground">{new Date(b.blockedAt).toLocaleDateString('zh-CN')}</p>
                    </div>
                  </div>
                  <Button size="sm" variant="ghost" className="gap-1 text-muted-foreground hover:text-foreground" onClick={() => handleUnblock(b.id)}>
                    <X className="w-3.5 h-3.5" />取消屏蔽
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-3 mt-6">静音管理</h3>
      <Card>
        <CardContent className="p-5">
          {mutedUsers.length === 0 ? (
            <p className="text-sm text-muted-foreground">未静音任何用户</p>
          ) : (
            <div className="space-y-3">
              {mutedUsers.map(m => (
                <div key={m.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-xs font-medium">
                      {m.username.slice(0, 1)}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{m.username}</p>
                      <p className="text-xs text-muted-foreground">{new Date(m.mutedAt).toLocaleDateString('zh-CN')}</p>
                    </div>
                  </div>
                  <Button size="sm" variant="ghost" className="gap-1 text-muted-foreground hover:text-foreground" onClick={() => handleUnmute(m.id)}>
                    <X className="w-3.5 h-3.5" />取消静音
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
