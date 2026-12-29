// server/src/types/agent.ts — Agent 系统类型定义

export interface UserProfile {
  id: string
  userId: string
  interestTags: string[]
  knowledgeGaps: string[]
  preferredSubjects: string[]
  activityLevel: number
  totalQuestions: number
  totalConversations: number
  lastActiveAt: string | null
  streakDays: number
  updatedAt: string
}

export interface Recommendation {
  id: string
  title: string
  contentType: string
  summary: string
  reason: string
  reasonType: 'memory' | 'tag' | 'gap' | 'hotness'
  score: number
  tags: string[]
  createdAt: string
}

export interface LearningReminder {
  id: string
  userId: string
  type: 'daily_digest' | 'new_content' | 'review_nudge' | 'streak'
  title: string
  body: string
  relatedContentIds: string[]
  isRead: boolean
  isDismissed: boolean
  createdAt: string
}

export interface ContentRow {
  id: string
  title: string
  body: string
  summary: string | null
  content_type: string
  tags: string[] | null
  extra: Record<string, unknown> | null
  hotness: number
  created_at: string
  published_at: string | null
}
