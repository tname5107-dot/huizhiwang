// Agent Zustand store — 推荐、画像、提醒状态管理
import { create } from 'zustand'
import type { AgentRecommendation, AgentUserProfile, AgentLearningReminder } from '@/types'

interface AgentState {
  // 推荐
  recommendations: AgentRecommendation[]
  recommendationsLoading: boolean

  // 画像
  profile: AgentUserProfile | null
  profileLoading: boolean

  // 提醒
  reminders: AgentLearningReminder[]
  remindersLoading: boolean
  unreadCount: number

  // Actions
  fetchRecommendations: (module?: string) => Promise<void>
  fetchProfile: () => Promise<void>
  fetchReminders: () => Promise<void>
  fetchUnreadCount: () => Promise<void>
  markReminderRead: (id: string) => Promise<void>
  dismissReminder: (id: string) => Promise<void>
  refreshProfile: () => Promise<void>
}

export const useAgentStore = create<AgentState>((set) => ({
  recommendations: [],
  recommendationsLoading: false,
  profile: null,
  profileLoading: false,
  reminders: [],
  remindersLoading: false,
  unreadCount: 0,

  fetchRecommendations: async (module) => {
    set({ recommendationsLoading: true })
    try {
      const params = new URLSearchParams()
      if (module) params.set('module', module)
      const res = await fetch(`/api/agent/recommendations?${params}`)
      if (!res.ok) throw new Error('Failed')
      const data = await res.json()
      set({ recommendations: data.items || [] })
    } catch (err) {
      console.error('fetchRecommendations error:', err)
      set({ recommendations: [] })
    } finally {
      set({ recommendationsLoading: false })
    }
  },

  fetchProfile: async () => {
    set({ profileLoading: true })
    try {
      const res = await fetch('/api/agent/profile')
      if (!res.ok) throw new Error('Failed')
      const data = await res.json()
      set({ profile: data })
    } catch (err) {
      console.error('fetchProfile error:', err)
    } finally {
      set({ profileLoading: false })
    }
  },

  fetchReminders: async () => {
    set({ remindersLoading: true })
    try {
      const res = await fetch('/api/agent/reminders?limit=20')
      if (!res.ok) throw new Error('Failed')
      const data = await res.json()
      set({ reminders: data.items || [] })
    } catch (err) {
      console.error('fetchReminders error:', err)
    } finally {
      set({ remindersLoading: false })
    }
  },

  fetchUnreadCount: async () => {
    try {
      const res = await fetch('/api/agent/reminders/unread-count')
      if (!res.ok) throw new Error('Failed')
      const data = await res.json()
      set({ unreadCount: data.count || 0 })
    } catch (err) {
      console.error('fetchUnreadCount error:', err)
    }
  },

  markReminderRead: async (id) => {
    try {
      await fetch(`/api/agent/reminders/${id}/read`, { method: 'POST' })
      set((s) => ({
        reminders: s.reminders.map(r => r.id === id ? { ...r, isRead: true } : r),
        unreadCount: Math.max(0, s.unreadCount - 1),
      }))
    } catch (err) {
      console.error('markReminderRead error:', err)
    }
  },

  dismissReminder: async (id) => {
    try {
      await fetch(`/api/agent/reminders/${id}/dismiss`, { method: 'POST' })
      set((s) => ({
        reminders: s.reminders.filter(r => r.id !== id),
        unreadCount: Math.max(0, s.unreadCount - 1),
      }))
    } catch (err) {
      console.error('dismissReminder error:', err)
    }
  },

  refreshProfile: async () => {
    try {
      const res = await fetch('/api/agent/profile/refresh', { method: 'POST' })
      if (!res.ok) throw new Error('Failed')
      const data = await res.json()
      set({ profile: data })
    } catch (err) {
      console.error('refreshProfile error:', err)
    }
  },
}))
