"use client"

import { useState, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { UserPlus, UserCheck, UserX } from 'lucide-react'

interface FollowButtonProps {
  userId: string
  isFollowing: boolean
  onToggle?: (newState: boolean) => void
  size?: 'sm' | 'default'
  className?: string
}

export function FollowButton({ userId, isFollowing: initialFollowing, onToggle, size = 'default', className }: FollowButtonProps) {
  const [following, setFollowing] = useState(initialFollowing)
  const [loading, setLoading] = useState(false)
  const [hovering, setHovering] = useState(false)

  const handleClick = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    setLoading(true)
    const newState = !following
    setFollowing(newState)
    onToggle?.(newState)

    try {
      await fetch(`/api/users/${userId}/follow`, { method: newState ? 'POST' : 'DELETE' })
    } catch {
      setFollowing(!newState)
      onToggle?.(!newState)
    } finally {
      setLoading(false)
    }
  }, [userId, following, onToggle])

  if (following) {
    return (
      <Button
        size={size}
        variant={hovering ? 'destructive' : 'default'}
        className={cn('gap-1.5', className)}
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        onClick={handleClick}
        disabled={loading}
      >
        {hovering ? (
          <><UserX className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />取消关注</>
        ) : (
          <><UserCheck className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />已关注</>
        )}
      </Button>
    )
  }

  return (
    <Button
      size={size}
      variant="outline"
      className={cn('gap-1.5', className)}
      onClick={handleClick}
      disabled={loading}
    >
      <UserPlus className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
      关注
    </Button>
  )
}
