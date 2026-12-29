import type { User } from './user'

export type ContentStatus = 'pending' | 'published' | 'flagged' | 'withdrawn' | 'rejected' | 'appealing' | 'hidden' | 'deleted'

export const STATUS_LABELS: Record<ContentStatus, string> = {
  pending: '审核中',
  published: '已发布',
  flagged: '被举报',
  withdrawn: '已撤回',
  rejected: '已驳回',
  appealing: '申诉中',
  hidden: '已隐藏',
  deleted: '已删除',
}

export const STATUS_COLORS: Record<ContentStatus, string> = {
  pending: 'bg-chart-4/15 text-chart-4 border-chart-4/20',
  published: 'bg-chart-3/15 text-chart-3 border-chart-3/20',
  flagged: 'bg-chart-1/15 text-chart-1 border-chart-1/20',
  withdrawn: 'bg-muted text-muted-foreground border-border/40',
  rejected: 'bg-destructive/15 text-destructive border-destructive/20',
  appealing: 'bg-chart-2/15 text-chart-2 border-chart-2/20',
  hidden: 'bg-muted text-muted-foreground border-border/40',
  deleted: 'bg-destructive/15 text-destructive border-destructive/20',
}

export const CATEGORY_COLORS: Record<string, string> = {
  // News categories
  academic: 'bg-chart-2/15 text-chart-2 border-chart-2/20',
  conference: 'bg-chart-5/15 text-chart-5 border-chart-5/20',
  industry: 'bg-chart-4/15 text-chart-4 border-chart-4/20',
  policy: 'bg-chart-1/15 text-chart-1 border-chart-1/20',
  exam: 'bg-chart-3/15 text-chart-3 border-chart-3/20',
  // Community types
  experience: 'bg-chart-3/15 text-chart-3 border-chart-3/20',
  knowledge: 'bg-chart-2/15 text-chart-2 border-chart-2/20',
  question: 'bg-chart-4/15 text-chart-4 border-chart-4/20',
  // Collaboration types
  find_teacher: 'bg-chart-5/15 text-chart-5 border-chart-5/20',
  find_student: 'bg-chart-2/15 text-chart-2 border-chart-2/20',
  find_classmate: 'bg-chart-3/15 text-chart-3 border-chart-3/20',
  find_partner: 'bg-chart-1/15 text-chart-1 border-chart-1/20',
  // Education levels
  primary: 'bg-chart-3/15 text-chart-3 border-chart-3/20',
  junior: 'bg-chart-2/15 text-chart-2 border-chart-2/20',
  senior: 'bg-chart-5/15 text-chart-5 border-chart-5/20',
  university: 'bg-chart-1/15 text-chart-1 border-chart-1/20',
  professional: 'bg-chart-4/15 text-chart-4 border-chart-4/20',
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
  primary: [
    '语文', '数学', '英语', '科学', '道德与法治',
    '信息技术', '美术', '音乐', '体育', '书法', '劳动', '综合实践',
  ],
  junior: [
    '语文', '数学', '英语', '物理', '化学', '生物',
    '历史', '地理', '道德与法治', '信息技术', '体育',
    '音乐', '美术', '心理健康',
  ],
  senior: [
    '语文', '数学', '英语', '物理', '化学', '生物',
    '历史', '地理', '思想政治', '信息技术', '通用技术',
    '体育', '音乐', '美术', '心理',
  ],
  university: [
    '高等数学', '线性代数', '概率论', '大学物理', '大学英语',
    '计算机科学', '数据结构', '操作系统', '计算机网络', '数据库',
    '软件工程', '人工智能', '机械工程', '电子信息', '土木工程',
    '医学综合', '法学', '经济学', '管理学', '会计学',
    '文学', '历史学', '哲学', '理学', '农学', '艺术学',
  ],
  professional: [
    '编程开发', '设计创作', '语言学习', '职业技能', '兴趣爱好', '考试考证',
    '数据分析', '项目管理', '市场营销', '财务管理', '人力资源',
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
  purchaseLink?: string
  likesCount: number
  commentsCount: number
  bookmarksCount: number
  viewsCount: number
  hotness: number
  featured: boolean
  createdAt: string
  updatedAt: string
  reviewLogs?: Array<{
    action: string
    reason: string
    operatorType: string
    createdAt: string
  }>
}

export interface Comment {
  id: string
  knowledgeId?: string
  postId?: string
  parentId?: string | null
  author: User
  content: string
  createdAt: string
  upvotes: number
  downvotes: number
  userVote: 'up' | 'down' | null
  replies: Comment[]
}

// ========== Community & Collaboration ==========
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

// ========== AI Q&A ==========
export interface Citation {
  contentId: string
  title: string
  module: string
  url: string
  relevance: number
  excerpt: string
}

export interface AiMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  citations: Citation[]
  confidence: number | null
  feedback: 'helpful' | 'not_helpful' | null
  createdAt: string
}

export interface AiConversation {
  id: string
  title: string
  createdAt: string
  updatedAt: string
}

export type AiModule = 'knowledge' | 'community' | 'collaboration' | 'news'

export const AI_MODULE_LABELS: Record<AiModule, string> = {
  knowledge: '知无涯',
  community: '社区',
  collaboration: '协作',
  news: '资讯',
}

export const AI_MODULE_OPTIONS: { value: AiModule; label: string }[] = [
  { value: 'knowledge', label: '知无涯' },
  { value: 'community', label: '社区' },
  { value: 'collaboration', label: '协作' },
  { value: 'news', label: '资讯' },
]

// ========== AI Memory System ==========
export interface ContextState {
  contentId: string
  contentTitle: string
  currentChapter?: number
  chapterTitle?: string
  discussedChapters: number[]
  lastReferencedChapter?: number
}

export interface StructuredSummary {
  title: string
  chapters: Array<{ heading: string; level: number; summary: string }>
}

export interface UserMemory {
  id: string
  content: string
  sourceType: string
  memoryType: 'topic' | 'fact' | 'preference' | 'question'
  importance: number
  similarity: number
  createdAt: string
}

export interface KnowledgeEdge {
  id: string
  sourceType: string
  targetType: string
  edgeType: 'references' | 'discusses' | 'answers' | 'similar_to'
  weight: number
  metadata: Record<string, unknown>
}

export interface ChatResponse {
  conversationId: string
  answer: string
  citations: Citation[]
  confidence: number
  contextState?: ContextState | null
  structuredSummary?: StructuredSummary
  suggestedFollowUps?: string[]
  relatedMemories?: string[]
}

// ========== Historical Figures ==========
export interface Figure {
  id: string
  name: string
  nameEn?: string
  era?: string
  fields: string[]
  avatar?: string
  bio?: string
  quotes: string[]
  systemPrompt?: string
  searchKeywords: string[]
  status: 'draft' | 'published' | 'hidden'
  createdAt: string
  updatedAt: string
  sources?: FigureSource[]
  knowledgeEntries?: FigureKnowledgeEntry[]
}

export interface FigureSource {
  id: string
  sourceType: 'wikipedia' | 'book' | 'article' | 'manual'
  title?: string
  url?: string
  weight: number
  chunkCount: number
  processedAt?: string
  createdAt: string
}

export interface FigureKnowledgeEntry {
  contentId: string
  title: string
  summary?: string
  sourceTypeLabel?: string
  likesCount: number
  viewsCount: number
  createdAt: string
}

export interface FigureChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  citations?: Array<{ sourceTitle: string; sourceId: string; relevance: number; excerpt: string }>
  confidence: number | null
  createdAt: string
}

export const FIGURE_FIELD_FILTERS = ['全部', '数学', '物理学', '天文学', '哲学', '心理学', '科学', '文学', '政治', '军事', '技术', '商业', '中国', '西方'] as const

export const FIGURE_FIELD_LABELS: Record<string, string> = {
  '数学': '数学',
  '物理学': '物理',
  '天文学': '天文',
  '哲学': '哲学',
  '心理学': '心理学',
  '科学': '科学',
  '文学': '文学',
  '政治': '政治',
  '军事': '军事',
  '技术': '技术',
  '商业': '商业',
  '逻辑学': '逻辑学',
}

// ========== Column ==========
export interface ColumnArticle {
  id: string
  status?: ContentStatus
  title: string
  summary: string
  content: string
  tags: string[]
  author: User
  sourceQuestion?: string
  hotScore?: number
  outline?: { title: string; chapters: Array<{ heading: string; keyPoints: string[] }> }
  citations?: Array<{ text: string; source: string }>
  aiPipelineVersion?: string
  likesCount: number
  commentsCount: number
  bookmarksCount: number
  viewsCount: number
  hotness: number
  featured: boolean
  createdAt: string
  updatedAt: string
  publishedAt?: string
  extra?: {
    generated_images?: Array<{
      suffix: string
      base64: string
      mimeType: string
      createdAt: string
    }>
  }
}

/** Pipeline stage status for admin UI */
export interface PipelineStage {
  stage: number
  name: string
  status: 'pending' | 'running' | 'done' | 'error'
  output?: string
  error?: string
}

// ========== Column V2: Candidate Questions ==========
export interface CandidateQuestion {
  id: string
  question: string
  clusterId: string
  clusterLabel: string
  hotScore: number
  frequencyScore: number
  engagementScore: number
  relevanceScore: number
  freshnessScore: number
  sourceCount: number
  status: 'pending' | 'selected' | 'generating' | 'completed' | 'dismissed'
  generatedContentId?: string
  generatedTitle?: string
  createdAt: string
  updatedAt: string
}

export interface ClusterGroup {
  clusterId: string
  clusterLabel: string
  count: number
}

// ========== Active Agent ==========

export interface AgentRecommendation {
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

export interface AgentUserProfile {
  interestTags: string[]
  knowledgeGaps: string[]
  preferredSubjects: string[]
  activityLevel: number
  totalQuestions: number
  totalConversations: number
  streakDays: number
  lastActiveAt: string | null
}

export interface AgentLearningReminder {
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

export const AGENT_REASON_COLORS: Record<string, string> = {
  memory: 'bg-chart-2/15 text-chart-2 border-chart-2/20',
  tag: 'bg-chart-4/15 text-chart-4 border-chart-4/20',
  gap: 'bg-chart-5/15 text-chart-5 border-chart-5/20',
  hotness: 'bg-chart-1/15 text-chart-1 border-chart-1/20',
}

export const AGENT_REASON_ICONS: Record<string, string> = {
  memory: '🧠',
  tag: '🏷️',
  gap: '📖',
  hotness: '🔥',
}

export const AGENT_REMINDER_ICONS: Record<string, string> = {
  daily_digest: '🕐',
  new_content: '📌',
  review_nudge: '📖',
  streak: '🔥',
}

// ============ AI 学习规划向导类型 ============

/** 学习历史与背景 */
export interface LearningHistory {
  /** 最近一次考试/测验时间 */
  lastExamDate?: string
  /** 成绩趋势：上升/持平/下降 */
  scoreTrend?: '上升' | '持平' | '下降'
  /** 是否上过补习班/家教及效果 */
  tutoring?: { type: string; effect: string }[]
  /** 每天实际可投入学习的净时间（分钟） */
  dailyStudyMinutes?: number
  /** 当前使用的教辅/资料 */
  materials?: string[]
}

/** 学科特定信息（根据学科动态显示） */
export interface SubjectSpecificInfo {
  /** 薄弱章节/知识点（数学/物理/化学） */
  weakChapters?: string[]
  /** 计算错误频率（数学/物理） */
  calculationErrorFreq?: '很少' | '偶尔' | '经常'
  /** 阅读理解速度（英语/语文） */
  readingSpeed?: '快' | '中等' | '慢'
  /** 作文/主观题得分率（英语/语文） */
  essayScoreRate?: '高(>80%)' | '中(60-80%)' | '低(<60%)'
}

/** 心理状态与学习环境 */
export interface PsychState {
  /** 学习时的主要干扰源 */
  distractions?: string[]
  /** 对当前学科的情绪 */
  subjectEmotion?: '喜欢' | '一般' | '厌恶' | '恐惧'
  /** 考试焦虑程度 1-5 */
  examAnxiety?: number
  /** 是否有固定学习伙伴/讨论对象 */
  hasStudyPartner?: boolean
}

/** 目标细化 */
export interface GoalRefinement {
  /** 目标时间期限 */
  targetDeadline?: '1个月后' | '期中考试' | '期末考试' | '高考/中考' | '不限'
  /** 目标优先级 */
  targetPriority?: '必须达到' | '尽力而为' | '探索性'
  /** 除分数外的其他目标 */
  otherGoals?: string[]
}

/** 学生基本信息 */
export interface PlannerProfile {
  grade: string
  subject: string
  currentScore: { score: number; fullMark: number }
  targetScore: number
  textbookVersion: string
  availableTime?: string[]
  learningStyle?: string
  /** 学习历史与背景 (P0: 新增) */
  learningHistory?: LearningHistory
  /** 学科特定信息 (P0: 新增) */
  subjectSpecific?: SubjectSpecificInfo
  /** 心理状态与学习环境 (P0: 新增) */
  psychState?: PsychState
  /** 目标细化 (P0: 新增) */
  goalRefinement?: GoalRefinement
}

/** 单条诊断消息 */
export interface DiagnosisMessage {
  role: 'ai' | 'user'
  content: string
  options?: string[]
  stage?: string
}

// ============ v2.0: 学习系统诊断模型 ============

/** 诊断维度 (v2.1 增加 D6) */
export type DiagnosisDimension = 'D1-目标与动机' | 'D2-时间与精力' | 'D3-输入与吸收' | 'D4-输出与检索' | 'D5-复盘与迭代' | 'D6-情绪与自我认知'

/** 单个维度的诊断判断 */
export interface DimensionFinding {
  dimension: DiagnosisDimension
  finding: string
  severity: '高' | '中' | '低'
}

/** 表层症状 */
export interface SurfaceProblem {
  symptom: string
  frequency: '经常' | '有时' | '偶尔'
  context: string
}

/** 根因分析 */
export interface RootCause {
  dimension: DiagnosisDimension
  finding: string
  evidence: string
  severity: '高' | '中' | '低'
}

/** 可行动洞察 (v2.1) */
export interface ActionableInsight {
  insight: string
  reframe: string
  immediateAction: string
}

/** 诊断报告 (v2.1 — "问题-根因-行动"三段式) */
export interface DiagnosisReport {
  systemBottlenecks: DimensionFinding[]
  strengths: string[]
  riskFactors: string[]
  overallAssessment: string
  estimatedWeeks: number
  confidence: number
  /** v2.1 新增: 表层症状 */
  surfaceProblems?: SurfaceProblem[]
  /** v2.1 新增: 根因分析 */
  rootCauses?: RootCause[]
  /** v2.1 新增: 可行动洞察 */
  actionableInsights?: ActionableInsight[]
  /** v2.1 新增: "明天开始"卡片 */
  tomorrowAction?: string
  /** v2.1 新增: "如果我是你"场景描述 */
  ifIWereYou?: string
  /** v2.1 新增: 常见误区预警 */
  commonPitfall?: string
  /** v2.1 新增: 成功信号 */
  successSignal?: string
}

/** 每日训练动作 (v2.1 — 增加触发条件和成功标准) */
export interface DailyAction {
  day: string
  action: string
  duration: number
  purpose: string
  /** 触发条件：在什么场景下执行 */
  trigger?: string
  /** 成功标准：怎样算完成了 */
  successCriteria?: string
  /** 常见失败模式及应对 */
  commonFailure?: string
  /** 最小可行版本（1分钟版） */
  minimalVersion?: string
  /** 环境设计提示 */
  environmentHint?: string
}

/** 周训练计划 */
export interface WeeklyPlan {
  week: number
  theme: string
  dailyTasks: DailyAction[]
}

/** 阶段检查点 */
export interface Checkpoint {
  week: number
  criteria: string
}

/** 计划进度 (v2.0 — completedTasks 替代 completedNodes) */
export interface PlanProgress {
  completedTasks: string[]
  currentNode: string | null
  stuckNodes: string[]
}

/** 完整学习计划 (v2.0 — 原则+周训练，不再包含知识路线图) */
export interface LearningPlan {
  id: string
  userId: string
  title: string
  subject: string
  grade: string
  textbookVersion?: string
  currentScore: { score: number; fullMark: number }
  targetScore: number
  availableTime: string[]
  learningStyle: string
  diagnosisReport: DiagnosisReport
  principles: string[]
  weeklyPlans: WeeklyPlan[]
  checkpoints: Checkpoint[]
  progress: PlanProgress
  progressHistory: { adjustedAt: string; snapshot: PlanProgress }[]
  status: 'draft' | 'active' | 'completed' | 'archived'
  createdAt: string
  updatedAt: string
}

/** 卡点/状态波动反馈建议 */
export interface StuckSuggestion {
  message: string
  adjustments: { action: string; detail: string }[]
}
