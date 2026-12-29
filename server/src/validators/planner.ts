import { z } from 'zod';

const VALID_GRADES = [
  '一年级', '二年级', '三年级', '四年级', '五年级', '六年级',
  '初一', '初二', '初三',
  '高一', '高二', '高三',
  '大一', '大二', '大三', '大四',
  '自学', '在职提升', '考证备考',
] as const;

const ALL_SUBJECTS = [
  // 小学
  '语文', '数学', '英语', '科学', '道德与法治',
  '信息技术', '美术', '音乐', '体育', '书法', '劳动', '综合实践',
  // 初中
  '物理', '化学', '生物', '历史', '地理', '心理健康',
  // 高中
  '思想政治', '通用技术', '心理',
  // 大学
  '高等数学', '线性代数', '概率论', '大学物理', '大学英语',
  '计算机科学', '数据结构', '操作系统', '计算机网络', '数据库',
  '软件工程', '人工智能', '机械工程', '电子信息', '土木工程',
  '医学综合', '法学', '经济学', '管理学', '会计学',
  '文学', '历史学', '哲学', '理学', '农学', '艺术学',
  // 专业/成人
  '编程开发', '设计创作', '语言学习', '职业技能', '兴趣爱好', '考试考证',
  '数据分析', '项目管理', '市场营销', '财务管理', '人力资源',
] as const;

export const profileSchema = z.object({
  grade: z.enum(VALID_GRADES, { message: '请选择有效的年级' }),
  subject: z.enum(ALL_SUBJECTS, { message: '请选择有效的学科' }),
  currentScore: z.object({
    score: z.number().min(0, '分数不能为负').max(150, '分数不能超过150'),
    fullMark: z.number().min(10, '满分不能低于10').max(150, '满分不能超过150'),
  }),
  targetScore: z.number().min(0, '分数不能为负').max(150, '分数不能超过150'),
  textbookVersion: z.string().max(100, '教材版本名称不能超过100个字符').default('不指定'),
  availableTime: z
    .array(z.enum(['weekday_morning', 'weekday_evening', 'weekend'], { message: '无效的时间选项' }))
    .optional(),
  learningStyle: z.enum(['视觉型', '听觉型', '读写型', '动觉型'], { message: '无效的学习风格' }).optional(),

  // v2.1: 学习历史与背景
  learningHistory: z.object({
    lastExamDate: z.string().optional(),
    scoreTrend: z.enum(['上升', '持平', '下降']).optional(),
    tutoring: z.array(z.object({
      type: z.string(),
      effect: z.string(),
    })).optional(),
    dailyStudyMinutes: z.number().min(0).max(600).optional(),
    materials: z.array(z.string()).optional(),
  }).optional(),

  // v2.1: 学科特定信息
  subjectSpecific: z.object({
    weakChapters: z.array(z.string()).optional(),
    calculationErrorFreq: z.enum(['很少', '偶尔', '经常']).optional(),
    readingSpeed: z.enum(['快', '中等', '慢']).optional(),
    essayScoreRate: z.enum(['高(>80%)', '中(60-80%)', '低(<60%)']).optional(),
  }).optional(),

  // v2.1: 心理状态与学习环境
  psychState: z.object({
    distractions: z.array(z.string()).optional(),
    subjectEmotion: z.enum(['喜欢', '一般', '厌恶', '恐惧']).optional(),
    examAnxiety: z.number().min(1).max(5).optional(),
    hasStudyPartner: z.boolean().optional(),
  }).optional(),

  // v2.1: 目标细化
  goalRefinement: z.object({
    targetDeadline: z.enum(['1个月后', '期中考试', '期末考试', '高考/中考', '不限']).optional(),
    targetPriority: z.enum(['必须达到', '尽力而为', '探索性']).optional(),
    otherGoals: z.array(z.string()).optional(),
  }).optional(),
});

export const answerSchema = z.object({
  sessionId: z.string().uuid('无效的会话ID'),
  answer: z.string().min(1, '回答不能为空').max(500, '回答不能超过500字'),
});

export const feedbackSchema = z.object({
  feedback: z.string().min(1, '反馈不能为空').max(1000, '反馈不能超过1000字'),
  preserveProgress: z.boolean().default(true),
});

export const progressSchema = z.object({
  completedTasks: z.array(z.string().min(1, '任务标识不能为空')),
  currentNode: z.string().min(1, '节点ID不能为空').optional(),
  stuckNodes: z.array(z.string().min(1, '节点ID不能为空')).optional(),
});

export const stuckSchema = z.object({
  nodeId: z.string().min(1, '节点ID不能为空'),
  description: z.string().min(1, '请描述卡点情况').max(500, '描述不能超过500字'),
});

export type PlannerProfile = z.infer<typeof profileSchema>;
