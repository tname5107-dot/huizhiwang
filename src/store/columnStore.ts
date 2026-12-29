import { create } from 'zustand'
import type { ColumnArticle } from '@/types'

interface ColumnState {
  items: ColumnArticle[]
  currentItem: ColumnArticle | null
  loading: boolean
  error: string | null
  setItems: (items: ColumnArticle[]) => void
  setCurrentItem: (item: ColumnArticle | null) => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  addItem: (item: ColumnArticle) => void
}

export const useColumnStore = create<ColumnState>((set) => ({
  items: [],
  currentItem: null,
  loading: false,
  error: null,
  setItems: (items) => set({ items }),
  setCurrentItem: (item) => set({ currentItem: item }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
  addItem: (item) => set((s) => ({ items: [item, ...s.items] })),
}))
