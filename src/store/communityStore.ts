import { create } from 'zustand'
import type { CommunityPost } from '@/types'

interface CommunityState {
  posts: CommunityPost[]
  currentPost: CommunityPost | null
  loading: boolean
  setPosts: (posts: CommunityPost[]) => void
  setCurrentPost: (post: CommunityPost | null) => void
  setLoading: (loading: boolean) => void
  addPost: (post: CommunityPost) => void
}

export const useCommunityStore = create<CommunityState>((set) => ({
  posts: [],
  currentPost: null,
  loading: false,
  setPosts: (posts) => set({ posts }),
  setCurrentPost: (post) => set({ currentPost: post }),
  setLoading: (loading) => set({ loading }),
  addPost: (post) => set((s) => ({ posts: [post, ...s.posts] })),
}))
