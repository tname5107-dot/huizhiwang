// ========== User ==========
export interface User {
  id: string
  username: string
  avatar: string
  bio: string
  selfIntro?: string
  goodAt?: string[]
  role: 'user' | 'admin'
}

export type ContentStatus = 'pending' | 'published' | 'flagged' | 'withdrawn' | 'rejected' | 'appealing' | 'hidden'

export const STATUS_LABELS: Record<ContentStatus, string> = {
  pending: '审核中',
  published: '已发布',
  flagged: '被举报',
  withdrawn: '已撤回',
  rejected: '已驳回',
  appealing: '申诉中',
  hidden: '已隐藏',
}

export const STATUS_COLORS: Record<ContentStatus, string> = {
  pending: 'bg-yellow-500/15 text-yellow-600 border-yellow-500/20',
  published: 'bg-green-500/15 text-green-600 border-green-500/20',
  flagged: 'bg-red-500/15 text-red-600 border-red-500/20',
  withdrawn: 'bg-gray-500/15 text-gray-600 border-gray-500/20',
  rejected: 'bg-red-500/15 text-red-600 border-red-500/20',
  appealing: 'bg-blue-500/15 text-blue-600 border-blue-500/20',
  hidden: 'bg-gray-500/15 text-gray-600 border-gray-500/20',
}

// ========== Education System ==========
export type EducationLevel = 'primary' | 'junior' | 'senior' | 'university' | 'professional'

export const EDUCATION_LEVELS: { value: EducationLevel; label: string }[] = [
  { value: 'primary', label: '小学' },
  { value: 'junior', label: '初中' },
  { value: 'senior', label: '高中' },
  { value: 'university', label: '大学' },
  { value: 'professional', label: '专业' },
]

export interface Subject {
  level: EducationLevel
  name: string
}

export const SUBJECTS: Record<EducationLevel, string[]> = {
  primary: ['语文', '数学', '英语', '科学', '道德与法治'],
  junior: ['语文', '数学', '英语', '物理', '化学', '生物', '历史', '地理', '政治'],
  senior: ['语文', '数学', '英语', '物理', '化学', '生物', '历史', '地理', '政治'],
  university: [
    '计算机科学', '机械工程', '电子信息', '土木工程', '医学',
    '法学', '经济学', '管理学', '文学', '理学', '农学', '艺术学',
  ],
  professional: [
    '编程开发', '设计创作', '语言学习', '职业技能', '兴趣爱好', '考试考证',
  ],
}

// ========== Knowledge ==========
export interface KnowledgeItem {
  id: string
  status?: ContentStatus
  title: string
  summary: string
  content: string
  cover?: string
  educationLevel: EducationLevel
  subject: string
  tags: string[]
  author: User
  type: 'article' | 'file'
  fileUrl?: string
  fileName?: string
  fileType?: string
  extractedText?: string
  likesCount: number
  commentsCount: number
  bookmarksCount: number
  viewsCount: number
  hotness: number
  featured: boolean
  createdAt: string
  updatedAt: string
}

export interface Comment {
  id: string
  knowledgeId?: string
  postId?: string
  author: User
  content: string
  createdAt: string
  replies: Comment[]
}

// ========== Community ==========
export type CommunityPostType = 'experience' | 'knowledge' | 'question'

export const COMMUNITY_TABS: { value: CommunityPostType; label: string }[] = [
  { value: 'experience', label: '经验分享' },
  { value: 'knowledge', label: '知识分享' },
  { value: 'question', label: '提问求助' },
]

export type CollaborationType = 'find_teacher' | 'find_student' | 'find_classmate' | 'find_partner'

export const COLLABORATION_TABS: { value: CollaborationType; label: string }[] = [
  { value: 'find_teacher', label: '找老师' },
  { value: 'find_student', label: '找学生' },
  { value: 'find_classmate', label: '找同学' },
  { value: 'find_partner', label: '找伙伴' },
]

// Hotness: likes*2 + comments*3 + bookmarks*5 + views*0.5, decays 5% per day
export function calcHotness(likes: number, comments: number, bookmarks: number, views: number, daysAgo: number): number {
  const raw = likes * 2 + comments * 3 + bookmarks * 5 + views * 0.5
  return Math.round(raw * Math.pow(0.95, daysAgo))
}

export type SortMode = 'hotness' | 'newest' | 'oldest'

export const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: 'hotness', label: '按热度' },
  { value: 'newest', label: '最新' },
  { value: 'oldest', label: '最早' },
]

export type TimeFilter = 'all' | 'today' | 'week' | 'month' | '3months'

export const TIME_FILTERS: { value: TimeFilter; label: string }[] = [
  { value: 'all', label: '全部时间' },
  { value: 'today', label: '今天' },
  { value: 'week', label: '本周' },
  { value: 'month', label: '本月' },
  { value: '3months', label: '近三个月' },
]

export interface CommunityPost {
  id: string
  status?: ContentStatus
  type: CommunityPostType | CollaborationType
  title: string
  content: string
  tags: string[]
  author: User
  likesCount: number
  commentsCount: number
  viewsCount: number
  hotness: number
  featured: boolean
  answers?: CommunityPost[]
  isAnswer?: boolean
  parentId?: string
  createdAt: string
  updatedAt: string
}

// ========== Messaging ==========
export interface Message {
  id: string
  fromId: string
  toId: string
  content: string
  type: 'text' | 'image'
  createdAt: string
}

export interface Conversation {
  userId: string
  user: User
  lastMessage: Message
  unreadCount: number
}

export type FriendRequestStatus = 'pending' | 'accepted' | 'rejected'

export interface FriendRequest {
  id: string
  fromId: string
  toId: string
  status: FriendRequestStatus
  createdAt: string
}

export interface Notification {
  id: string
  type: 'friend_request' | 'friend_accepted' | 'new_comment' | 'new_answer'
  fromUser: User
  message: string
  read: boolean
  createdAt: string
  link?: string
}

// ========== Reports & Appeals ==========
export interface Report {
  id: string
  contentId: string
  reporterId: string
  reason: string
  detail?: string
  status: string
  reviewedBy?: string
  reviewedAt?: string
  createdAt: string
  title?: string
  contentType?: string
}

export interface Appeal {
  id: string
  contentId: string
  userId: string
  reason: string
  status: string
  reviewedBy?: string
  reviewedAt?: string
  createdAt: string
  title?: string
  contentType?: string
}

// ========== Trending & Leaderboards ==========
export interface TrendingTopic {
  topic: string
  mentionCount: number
  trending: 'up' | 'down' | 'stable'
}

export interface ReputationEntry {
  user: User
  rating: number
  reviewCount: number
  category: 'teacher' | 'student' | 'classmate' | 'partner'
}

export interface ActiveUserEntry {
  user: User
  postCount: number
  lastActiveAt: string
}

// ========== News ==========
export type NewsCategory = 'academic' | 'conference' | 'industry' | 'policy' | 'exam'

export const NEWS_CATEGORIES: { value: NewsCategory; label: string }[] = [
  { value: 'academic', label: '学术论文' },
  { value: 'conference', label: '会议通知' },
  { value: 'industry', label: '行业动态' },
  { value: 'policy', label: '政策解读' },
  { value: 'exam', label: '考试资讯' },
]

export interface NewsItem {
  id: string
  status?: ContentStatus
  title: string
  summary: string
  content: string
  cover?: string
  category: NewsCategory
  source: string
  sourceUrl?: string
  tags: string[]
  author: User
  likesCount: number
  commentsCount: number
  bookmarksCount: number
  viewsCount: number
  hotness: number
  featured: boolean
  createdAt: string
  updatedAt: string
}
