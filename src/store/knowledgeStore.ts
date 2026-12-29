import { create } from 'zustand'
import type { KnowledgeItem } from '@/types'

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
