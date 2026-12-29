import { useState, useEffect, useCallback } from 'react'
import type { KnowledgeItem, CommunityPost } from '@/types'

interface ProfileData {
  knowledge: KnowledgeItem[]
  posts: CommunityPost[]
  bookmarks: KnowledgeItem[]
  bookmarkedPosts: CommunityPost[]
  likes: KnowledgeItem[]
  likedPosts: CommunityPost[]
  followerCount: number
  followingCount: number
}

export function useProfileData(userId: string | undefined) {
  const [data, setData] = useState<ProfileData>({
    knowledge: [], posts: [], bookmarks: [], bookmarkedPosts: [],
    likes: [], likedPosts: [], followerCount: 0, followingCount: 0,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(() => {
    if (!userId) return
    setLoading(true)
    setError(null)
    Promise.all([
      fetch(`/api/users/${userId}`).then(r => r.json()),
      fetch('/api/bookmarks?type=knowledge').then(r => r.json()),
      fetch('/api/bookmarks?type=community').then(r => r.json()),
      fetch('/api/likes?type=knowledge').then(r => r.json()),
      fetch('/api/likes?type=community').then(r => r.json()),
    ]).then(([profileData, bm, bp, lk, lp]) => {
      setData({
        knowledge: profileData.knowledge || [],
        posts: profileData.posts || [],
        bookmarks: bm,
        bookmarkedPosts: bp,
        likes: lk,
        likedPosts: lp,
        followerCount: profileData.user?.followerCount ?? 0,
        followingCount: profileData.user?.followingCount ?? 0,
      })
    }).catch(err => {
      console.error('Failed to load profile:', err)
      setError('加载失败，请稍后重试')
    }).finally(() => {
      setLoading(false)
    })
  }, [userId])

  useEffect(() => { fetchData() }, [fetchData])

  return { ...data, loading, error, refetch: fetchData }
}
