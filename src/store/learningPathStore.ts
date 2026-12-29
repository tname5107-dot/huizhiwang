// learningPathStore — 学习路径状态管理
import { create } from 'zustand'

export interface PathNode {
  id: string
  label: string
  type: 'concept' | 'skill' | 'resource'
  description: string
  contentIds: number[]
  estimatedMinutes: number
}

export interface PathEdge {
  source: string
  target: string
  relation: 'prerequisite' | 'related' | 'next'
}

export interface PathProgress {
  completedNodes: string[]
  currentNode: string | null
  startedAt?: string
  completedAt?: string
}

export interface LearningPath {
  id: string
  userId: string
  title: string
  topic: string
  description?: string
  difficulty: 'beginner' | 'intermediate' | 'advanced'
  nodes: PathNode[]
  edges: PathEdge[]
  progress: PathProgress
  status: 'active' | 'completed' | 'archived'
  sourceContentIds: number[]
  createdAt: string
  updatedAt: string
}

interface LearningPathState {
  paths: LearningPath[]
  currentPath: LearningPath | null
  loading: boolean
  generating: boolean
  error: string

  // Actions
  fetchPaths: (status?: string) => Promise<void>
  fetchPath: (id: string) => Promise<void>
  generatePath: (topic: string, difficulty?: string) => Promise<LearningPath | null>
  updateProgress: (pathId: string, completedNodes: string[], currentNode?: string | null) => Promise<void>
  toggleNodeComplete: (nodeId: string) => Promise<void>
  archivePath: (pathId: string) => Promise<void>
  deletePath: (pathId: string) => Promise<void>
  reset: () => void
}

export const useLearningPathStore = create<LearningPathState>((set, get) => ({
  paths: [],
  currentPath: null,
  loading: false,
  generating: false,
  error: '',

  fetchPaths: async (status) => {
    set({ loading: true, error: '' })
    try {
      const params = status ? `?status=${status}` : ''
      const res = await fetch(`/api/learning-paths${params}`, { credentials: 'include' })
      if (!res.ok) throw new Error('获取学习路径失败')
      const data = await res.json()
      set({ paths: data.items, loading: false })
    } catch (err: any) {
      set({ error: err.message || '获取学习路径失败', loading: false })
    }
  },

  fetchPath: async (id) => {
    set({ loading: true, error: '' })
    try {
      const res = await fetch(`/api/learning-paths/${id}`, { credentials: 'include' })
      if (!res.ok) throw new Error('获取学习路径失败')
      const data = await res.json()
      set({ currentPath: data, loading: false })
    } catch (err: any) {
      set({ error: err.message || '获取学习路径失败', loading: false })
    }
  },

  generatePath: async (topic, difficulty = 'intermediate') => {
    set({ generating: true, error: '' })
    try {
      const res = await fetch('/api/learning-paths', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ topic, difficulty }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || '生成失败')
      }
      const path = await res.json()
      set(state => ({
        paths: [path, ...state.paths],
        currentPath: path,
        generating: false,
      }))
      return path
    } catch (err: any) {
      set({ error: err.message || '生成学习路径失败', generating: false })
      return null
    }
  },

  updateProgress: async (pathId, completedNodes, currentNode) => {
    try {
      const res = await fetch(`/api/learning-paths/${pathId}/progress`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ completedNodes, currentNode }),
      })
      if (!res.ok) throw new Error('更新进度失败')
      const updated = await res.json()
      set(state => ({
        currentPath: state.currentPath?.id === pathId ? updated : state.currentPath,
        paths: state.paths.map(p => p.id === pathId ? updated : p),
      }))
    } catch (err: any) {
      set({ error: err.message || '更新进度失败' })
    }
  },

  toggleNodeComplete: async (nodeId) => {
    const { currentPath } = get()
    if (!currentPath) return

    const progress = { ...currentPath.progress }
    const idx = progress.completedNodes.indexOf(nodeId)
    if (idx >= 0) {
      progress.completedNodes = progress.completedNodes.filter(id => id !== nodeId)
    } else {
      progress.completedNodes = [...progress.completedNodes, nodeId]
    }

    // Find next uncompleted node
    const nextNode = currentPath.nodes.find(
      n => !progress.completedNodes.includes(n.id) && n.id !== progress.currentNode
    )
    progress.currentNode = nextNode?.id || null

    await get().updateProgress(currentPath.id, progress.completedNodes, progress.currentNode)
  },

  archivePath: async (pathId) => {
    try {
      const res = await fetch(`/api/learning-paths/${pathId}/archive`, {
        method: 'PUT',
        credentials: 'include',
      })
      if (!res.ok) throw new Error('归档失败')
      set(state => ({
        paths: state.paths.map(p => p.id === pathId ? { ...p, status: 'archived' as const } : p),
        currentPath: state.currentPath?.id === pathId
          ? { ...state.currentPath, status: 'archived' as const }
          : state.currentPath,
      }))
    } catch (err: any) {
      set({ error: err.message || '归档失败' })
    }
  },

  deletePath: async (pathId) => {
    try {
      const res = await fetch(`/api/learning-paths/${pathId}`, {
        method: 'DELETE',
        credentials: 'include',
      })
      if (!res.ok) throw new Error('删除失败')
      set(state => ({
        paths: state.paths.filter(p => p.id !== pathId),
        currentPath: state.currentPath?.id === pathId ? null : state.currentPath,
      }))
    } catch (err: any) {
      set({ error: err.message || '删除失败' })
    }
  },

  reset: () => set({ paths: [], currentPath: null, loading: false, generating: false, error: '' }),
}))
