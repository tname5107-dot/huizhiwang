import { create } from 'zustand'
import type { KnowledgeItem, CommunityPost } from '@/types'

interface KnowledgeState {
  items: KnowledgeItem[]
  currentItem: KnowledgeItem | null
  loading: boolean
  setItems: (items: KnowledgeItem[]) => void
  setCurrentItem: (item: KnowledgeItem | null) => void
  setLoading: (loading: boolean) => void
  addItem: (item: KnowledgeItem) => void
}

export const useKnowledgeStore = create<KnowledgeState>((set) => ({
  items: [],
  currentItem: null,
  loading: false,
  setItems: (items) => set({ items }),
  setCurrentItem: (item) => set({ currentItem: item }),
  setLoading: (loading) => set({ loading }),
  addItem: (item) => set((s) => ({ items: [item, ...s.items] })),
}))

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
