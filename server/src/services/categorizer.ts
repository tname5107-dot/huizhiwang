interface CategoryResult {
  module: 'knowledge' | 'news' | 'community'
  educationLevel: string
  subject: string
  confidence: number
  reason: string
}

const LEVEL_PATTERNS: Array<{ pattern: RegExp | string; level: string; weight: number }> = [
  { pattern: /小[学教]|一年级|二年级|三年级|四年级|五年级|六年级/, level: 'primary', weight: 10 },
  { pattern: /初[中教]|七年级|八年级|九年级|初一|初二|初三|中考/, level: 'junior', weight: 10 },
  { pattern: /高[中教]|高一|高二|高三|高考|必修|选修/, level: 'senior', weight: 10 },
  { pattern: /大[学教]|本科|研究生|硕士|博士|论文|学术|答辩|导师|课题组|学分|绩点|四六级|四级|六级/, level: 'university', weight: 10 },
  { pattern: /考研|专升本|自考|成考|函授|在职研/, level: 'university', weight: 8 },
  { pattern: /公考|国考|省考|公务员|事业单位|教资|教师编|考证|职业资格|技能培训/, level: 'professional', weight: 8 },
]

const SUBJECT_KEYWORDS: Array<{ keywords: string[]; subject: string; level: string }> = [
  // Primary
  { keywords: ['语文', '作文', '阅读', '写字', '拼音', '识字'], subject: '语文', level: 'primary' },
  { keywords: ['数学', '算术', '几何', '代数', '奥数'], subject: '数学', level: 'primary' },
  { keywords: ['英语', '英文', '单词', '语法'], subject: '英语', level: 'primary' },
  { keywords: ['科学', '自然', '生物'], subject: '科学', level: 'primary' },
  // Junior
  { keywords: ['物理', '力学', '电学', '光学', '热学'], subject: '物理', level: 'junior' },
  { keywords: ['化学', '无机化学', '有机化学', '化学反应', '元素'], subject: '化学', level: 'junior' },
  { keywords: ['生物', '细胞', '基因', '进化'], subject: '生物', level: 'junior' },
  { keywords: ['历史', '朝代', '近代史', '世界史'], subject: '历史', level: 'junior' },
  { keywords: ['地理', '地图', '气候', '地形'], subject: '地理', level: 'junior' },
  { keywords: ['政治', '思政', '道德', '法治'], subject: '政治', level: 'junior' },
  // University - broad subject areas
  { keywords: ['计算机', '编程', '算法', '数据结构', 'Python', 'Java', 'C++', '前端', '后端', '人工智能', '机器学习', '深度学习'], subject: '计算机科学', level: 'university' },
  { keywords: ['电路', '电子', '通信', '信号', '嵌入式', '自动化', '芯片', '模电', '数电', '集成电路'], subject: '电子信息', level: 'university' },
  { keywords: ['机械', '制造', '材料', '力学', '工程图', '制图', '公差'], subject: '机械工程', level: 'university' },
  { keywords: ['土木', '建筑', '结构', '桥梁', '岩土', '混凝土'], subject: '土木工程', level: 'university' },
  { keywords: ['医学', '临床', '护理', '药学', '解剖', '病理', '药理', '内科', '外科'], subject: '医学', level: 'university' },
  { keywords: ['法学', '法律', '民法', '刑法', '宪法', '司法', '行政法'], subject: '法学', level: 'university' },
  { keywords: ['经济', '金融', '宏观', '微观', '会计', '财务', '管理', '审计', '税务', '证券'], subject: '经济学', level: 'university' },
  { keywords: ['文学', '语言学', '古代文学', '现代文学', '外国文学', '诗歌', '小说', '散文'], subject: '文学', level: 'university' },
  { keywords: ['无机化学', '有机化学', '分析化学', '物理化学', '高分子', '化工', '生物化学'], subject: '理学', level: 'university' },
  { keywords: ['数学分析', '高等数学', '线性代数', '概率论', '数理统计', '复变函数', '离散数学', '泛函'], subject: '理学', level: 'university' },
  { keywords: ['大学物理', '量子力学', '电动力学', '热力学', '光学', '原子物理', '核物理'], subject: '理学', level: 'university' },
  // Professional
  { keywords: ['编程', '开发', '前端', '后端', '全栈', '框架', 'React', 'Vue', 'Node.js'], subject: '编程开发', level: 'professional' },
  { keywords: ['设计', 'UI', 'UX', 'Ps', 'Ai', 'Pr', '剪辑', '摄影'], subject: '设计创作', level: 'professional' },
  { keywords: ['日语', '韩语', '法语', '德语', '雅思', '托福', '口语', '翻译'], subject: '语言学习', level: 'professional' },
  { keywords: ['电工', '焊工', '厨师', '驾照', '会计证', '教师证'], subject: '职业技能', level: 'professional' },
  { keywords: ['考研', '公考', '国考', '省考', '教资', 'CPA', 'CFA', '司法考试', '法考'], subject: '考试考证', level: 'professional' },
]

const NEWS_KEYWORDS = [
  '政策', '教育部', '教育厅', '教育局', '考试院', '招生', '录取', '分数线',
  '会议', '论坛', '峰会', '研讨会', '征文', '征稿', '期刊', '学报',
  '竞赛', '比赛', '报名', '通知', '公告', '公示',
  '行业', '趋势', '报告', '数据', '调查', '白皮书',
  '双减', '新课标', '教改', '课改',
]

const COMMUNITY_KEYWORDS = [
  '求助', '请问', '怎么', '如何', '怎样', '方法', '经验', '心得',
  '找老师', '找学生', '找同学', '找队友', '组队', '约学', '一起',
  '推荐', '分享', '讨论', '请教',
]

export function categorize(title: string, description = ''): CategoryResult {
  const text = `${title} ${description}`

  // Step 1: Detect module
  let moduleScore = { knowledge: 0, news: 0, community: 0 }

  for (const kw of NEWS_KEYWORDS) {
    if (text.includes(kw)) moduleScore.news++
  }
  for (const kw of COMMUNITY_KEYWORDS) {
    if (text.includes(kw)) moduleScore.community++
  }
  // Knowledge is default - always has a base score
  moduleScore.knowledge = 1

  const module = moduleScore.news > moduleScore.community && moduleScore.news > moduleScore.knowledge
    ? 'news'
    : moduleScore.community > moduleScore.knowledge
    ? 'community'
    : 'knowledge'

  // Step 2: Detect education level
  let levelScores: Record<string, number> = {}
  for (const lp of LEVEL_PATTERNS) {
    const match = typeof lp.pattern === 'string'
      ? text.includes(lp.pattern)
      : lp.pattern.test(text)
    if (match) {
      levelScores[lp.level] = (levelScores[lp.level] || 0) + lp.weight
    }
  }

  // Step 3: Detect subject
  let subjectScores: Array<{ subject: string; level: string; score: number }> = []
  for (const sk of SUBJECT_KEYWORDS) {
    let score = 0
    for (const kw of sk.keywords) {
      if (text.includes(kw)) score++
    }
    if (score > 0) {
      subjectScores.push({ subject: sk.subject, level: sk.level, score })
    }
  }
  subjectScores.sort((a, b) => b.score - a.score)

  // Step 4: Resolve best level and subject
  let educationLevel = ''
  let subject = ''
  let confidence = 0

  if (subjectScores.length > 0) {
    const best = subjectScores[0]
    subject = best.subject

    // If a specific level was detected, use it
    const levelEntries = Object.entries(levelScores).sort((a, b) => b[1] - a[1])
    if (levelEntries.length > 0) {
      educationLevel = levelEntries[0][0]
      confidence += Math.min(levelEntries[0][1] / 10, 1)
    } else {
      // Fall back to the subject's default level
      educationLevel = best.level
      confidence += 0.5
    }

    confidence += Math.min(best.score / 3, 0.5)
  } else {
    // No subject detected
    const levelEntries = Object.entries(levelScores).sort((a, b) => b[1] - a[1])
    if (levelEntries.length > 0) {
      educationLevel = levelEntries[0][0]
      confidence = Math.min(levelEntries[0][1] / 15, 0.7)
    } else {
      educationLevel = 'junior'
      subject = ''
      confidence = 0.1
    }
  }

  const reason = subject
    ? `检测到学科关键词"${subject}"及学段"${educationLevel}"`
    : module === 'news'
    ? '检测到资讯类关键词，建议发布到资讯板块'
    : module === 'community'
    ? '检测到交流类关键词，建议发布到社区'
    : `自动分类到${educationLevel}学段`

  return {
    module,
    educationLevel,
    subject,
    confidence: Math.min(confidence, 1),
    reason,
  }
}
