import type { User, KnowledgeItem, Comment, CommunityPost, Message, Conversation, FriendRequest, Notification, TrendingTopic, ReputationEntry, ActiveUserEntry, NewsItem, Report, Appeal, Figure, FigureSource } from '@/types'
import { calcHotness } from '@/types'

const now = Date.now()
const day = 86400000
const d = (daysAgo: number) => new Date(now - daysAgo * day).toISOString()

export const mockUsers: User[] = [
  { id: 'current', username: '陈老师', avatar: '', bio: '十年教学经验', selfIntro: '热爱分享知识的数学老师，专注中小学数学教育10年', goodAt: ['数学', '物理', '编程'], role: 'admin' },
  { id: '2', username: '数学达人', avatar: '', bio: '热爱数学分享', selfIntro: '985数学系在读，希望帮助更多人爱上数学', goodAt: ['数学', '统计学'], role: 'user' },
  { id: '3', username: '英语小帮手', avatar: '', bio: '英语学习方法论', selfIntro: '英语专业八级，3年英语家教经验', goodAt: ['英语', '语文'], role: 'user' },
  { id: '4', username: '物理学霸', avatar: '', bio: '物理竞赛金牌', selfIntro: '高中物理竞赛省级一等奖，现就读北大物理系', goodAt: ['物理', '数学'], role: 'user' },
  { id: '5', username: '化学探索者', avatar: '', bio: '有趣的化学实验', selfIntro: '化学师范专业，喜欢用实验解释化学原理', goodAt: ['化学', '生物'], role: 'user' },
  { id: '6', username: '文史爱好者', avatar: '', bio: '读万卷书行万里路', selfIntro: '热爱中国历史文化，擅长用故事讲历史', goodAt: ['历史', '语文', '地理'], role: 'user' },
  { id: '7', username: '编程小能手', avatar: '', bio: '全栈开发工程师', selfIntro: '5年全栈开发经验，擅长React和Python', goodAt: ['编程开发', '计算机科学'], role: 'user' },
  { id: '8', username: '医学生小陈', avatar: '', bio: '临床医学在读', selfIntro: '某985医学院大四学生，分享医学学习经验', goodAt: ['医学', '生物', '化学'], role: 'user' },
  { id: '9', username: '考研学姐', avatar: '', bio: '985上岸经验分享', selfIntro: '一战上岸985，乐于分享考研经验', goodAt: ['数学', '英语', '考研'], role: 'user' },
  { id: '10', username: '钢琴爱好者', avatar: '', bio: '音乐让生活更美好', selfIntro: '学钢琴15年，寻找一起练琴的伙伴', goodAt: ['兴趣爱好', '音乐'], role: 'user' },
]

function k(id: string, title: string, summary: string, content: string, level: string, subj: string, tags: string[], authorIdx: number, daysAgo: number, likes: number, comments: number, bookmarks: number, views: number, featured = false, type: 'article' | 'file' = 'article', fileName?: string): KnowledgeItem {
  return {
    id, title, summary, content,
    educationLevel: level as KnowledgeItem['educationLevel'], subject: subj, tags,
    author: mockUsers[authorIdx], type,
    fileName,
    likesCount: likes, commentsCount: comments, bookmarksCount: bookmarks, viewsCount: views,
    hotness: calcHotness(likes, comments, bookmarks, views, daysAgo),
    featured, createdAt: d(daysAgo), updatedAt: d(daysAgo),
  }
}

export const mockKnowledge: KnowledgeItem[] = [
  k('1', '初中数学：一元二次方程解法大全', '系统讲解一元二次方程的四种解法，附经典例题。', '<p>一元二次方程是初中数学的重要知识点...</p>', 'junior', '数学', ['数学', '方程', '初中'], 0, 8, 128, 23, 56, 2300, true),
  k('2', '高中物理：牛顿运动定律精讲', '深入理解牛顿三大定律及其应用场景，含高考真题解析。', '<p>牛顿运动定律是高中物理的基石...</p>', 'senior', '物理', ['物理', '牛顿', '高考'], 3, 5, 256, 45, 120, 4500, true),
  k('3', '小学英语：自然拼读法完整教程', '适合小学生的英语自然拼读学习材料。', '<p>自然拼读法是英语启蒙的最佳方法...</p>', 'primary', '英语', ['英语', '自然拼读', '小学'], 2, 10, 89, 12, 34, 1800, false, 'file', '自然拼读练习册.pdf'),
  k('4', '高考语文：作文素材积累与运用', '整理高考语文作文高频素材，附运用示例。', '<p>高考作文想要高分...</p>', 'senior', '语文', ['语文', '作文', '高考'], 5, 3, 312, 67, 189, 5600, true),
  k('5', '大学计算机：数据结构与算法入门', '计算机专业核心课程，图文讲解经典数据结构。', '<p>数据结构是计算机科学的基石...</p>', 'university', '计算机科学', ['计算机', '数据结构', '算法'], 6, 12, 176, 34, 89, 3100, false),
  k('6', '初中化学：元素周期表趣味记忆法', '通过故事和联想记忆法轻松记住前36个元素。', '<p>氢氦锂铍硼...</p>', 'junior', '化学', ['化学', '记忆法', '趣味'], 4, 15, 145, 28, 67, 2100, false),
  k('7', '专业技能：Python数据分析完整教程', '从零开始学习Python数据分析。', '<p>Python是数据分析领域最流行的语言...</p>', 'professional', '编程开发', ['Python', '数据分析', '编程'], 6, 14, 198, 41, 103, 4200, false),
  k('8', '高中历史：中国近代史时间线梳理', '清晰梳理1840-1949年中国近代史重要事件。', '<p>1840年，鸦片战争爆发...</p>', 'senior', '历史', ['历史', '中国近代史', '复习'], 5, 17, 234, 56, 145, 3800, false, 'file', '中国近代史时间线.pdf'),
  k('9', '大学医学：人体解剖学思维导图', '系统整理人体各大系统解剖结构，彩色思维导图。', '<p>人体解剖学是医学的基础课程...</p>', 'university', '医学', ['医学', '解剖', '思维导图'], 7, 16, 167, 29, 88, 2900, false, 'file', '人体解剖思维导图.pdf'),
  k('10', '初中英语：阅读理解高分技巧', '掌握阅读理解5大题型解题技巧，考试不再怕。', '<p>英语阅读理解是中考的重头戏...</p>', 'junior', '英语', ['英语', '阅读', '中考'], 2, 1, 89, 15, 42, 1560, false),
  k('11', '高中数学：导数压轴题解题模板', '高考导数大题满分攻略，含近5年真题精析。', '<p>导数是高考数学的必考题型...</p>', 'senior', '数学', ['数学', '导数', '高考'], 0, 0, 45, 8, 23, 890, false),
  k('12', '专业技能：UI设计入门与Figma实战', '从零开始学UI设计，Figma工具全流程教学。', '<p>UI设计是互联网行业最热门的岗位之一...</p>', 'professional', '设计创作', ['设计', 'Figma', 'UI'], 7, 6, 123, 19, 56, 2100, false),
]

// Helper for community posts
function p(id: string, type: string, title: string, content: string, tags: string[], authorIdx: number, daysAgo: number, likes: number, comments: number, views: number, featured = false, answers?: CommunityPost[]): CommunityPost {
  return {
    id, type: type as CommunityPost['type'], title, content, tags,
    author: mockUsers[authorIdx],
    likesCount: likes, commentsCount: comments, viewsCount: views,
    hotness: calcHotness(likes, comments, 0, views, daysAgo),
    featured, answers,
    createdAt: d(daysAgo), updatedAt: d(daysAgo),
  }
}

export const mockCommunityPosts: CommunityPost[] = [
  p('p1', 'experience', '我是如何从60分提升到90分的——初中数学提分经验',
    '<p>之前数学一直在及格线徘徊，经过一个学期...</p>',
    ['数学', '学习方法', '提分'], 1, 2, 342, 56, 2300, true),
  p('p2', 'knowledge', '分享一套自制的初中物理实验视频合集',
    '<p>录制了20个初中物理经典实验...</p>',
    ['物理', '实验', '视频'], 3, 3, 189, 23, 1500, false),
  p('p3', 'question', '高中化学的摩尔计算总是搞不懂，求推荐好的学习方法？',
    '<p>每次做到摩尔相关的计算题就头疼...</p>',
    ['化学', '摩尔', '求助'], 1, 4, 67, 34, 890, false, [
      p('p3a1', 'question', '', '<p>推荐把摩尔想成"化学中的一打"...</p>', [], 4, 3, 45, 5, 0, false),
    ]),
  p('p4', 'experience', '高考倒计时100天复习计划分享',
    '<p>去年高考总分685，分享一下百日冲刺计划...</p>',
    ['高考', '复习计划', '经验'], 3, 5, 567, 89, 4500, true),
  p('p5', 'question', '英语单词背了又忘，有什么高效记忆方法？',
    '<p>每天花2小时背单词，但一周后基本忘光了...</p>',
    ['英语', '单词', '记忆'], 5, 6, 123, 45, 1200, false),
  // Collaboration posts
  p('p6', 'find_teacher', '初三学生找数学家教老师，目标中考冲刺',
    '<p>坐标北京海淀，初三在读，数学偏弱...</p>',
    ['数学', '中考', '北京'], 1, 1, 56, 23, 780, false),
  p('p7', 'find_student', '985大学物理系，寻一名高中生物理辅导',
    '<p>本人985物理系大三，有2年家教经验...</p>',
    ['物理', '高中', '家教'], 3, 2, 89, 34, 1200, false),
  p('p8', 'find_classmate', '备战2027考研，找研友互相监督打卡',
    '<p>目标计算机408，每天打卡学习...</p>',
    ['考研', '408', '打卡'], 8, 1, 134, 67, 2100, false),
  p('p9', 'find_partner', '寻找一起学钢琴的朋友，互相切磋',
    '<p>学了15年钢琴，在朝阳区，想找同好...</p>',
    ['钢琴', '音乐', '北京'], 9, 3, 78, 19, 650, false),
  p('p10', 'find_teacher', '零基础想学Python，找一位编程老师',
    '<p>文科生转行，从零开始学编程...</p>',
    ['Python', '编程', '零基础'], 5, 2, 92, 31, 980, false),
]

export const mockComments: Comment[] = [
  { id: 'c1', knowledgeId: '1', parentId: null, author: mockUsers[1], content: '讲解得很清晰，特别是配方法那部分！', createdAt: d(1), upvotes: 3, downvotes: 0, userVote: null, replies: [
    { id: 'c1r1', knowledgeId: '1', parentId: 'c1', author: mockUsers[0], content: '谢谢！有问题可以随时交流。', createdAt: d(0.5), upvotes: 1, downvotes: 0, userVote: null, replies: [] },
  ]},
  { id: 'c2', knowledgeId: '1', parentId: null, author: mockUsers[2], content: '期待更多初中数学的内容。', createdAt: d(1.5), upvotes: 0, downvotes: 0, userVote: null, replies: [] },
  { id: 'c3', knowledgeId: '2', parentId: null, author: mockUsers[3], content: '牛顿定律讲得很透彻，推荐给学生了。', createdAt: d(2), upvotes: 0, downvotes: 0, userVote: null, replies: [] },
]

// Bookmark & Like tracking for current user
export const mockBookmarkedIds = new Set<string>(['1', '4', 'p1', 'p4'])
export const mockLikedItems: { id: string; likedAt: string }[] = [
  { id: '1', likedAt: d(0.5) },
  { id: '2', likedAt: d(1) },
  { id: '4', likedAt: d(2) },
  { id: 'p1', likedAt: d(0.3) },
  { id: 'p2', likedAt: d(3) },
  { id: 'p4', likedAt: d(1.5) },
  { id: 'p8', likedAt: d(8) }, // older than 5 days, might auto-clear
]

// Messages
export const mockMessages: Message[] = [
  { id: 'm1', fromId: 'current', toId: '2', content: '你好！看了你的数学分享，很受启发', type: 'text', createdAt: d(0.3) },
  { id: 'm2', fromId: '2', toId: 'current', content: '谢谢陈老师！我还有很多问题想请教您', type: 'text', createdAt: d(0.28) },
  { id: 'm3', fromId: 'current', toId: '2', content: '当然可以，随时问我', type: 'text', createdAt: d(0.25) },
  { id: 'm4', fromId: '3', toId: 'current', content: '陈老师好，想跟你交流一下英语教学经验', type: 'text', createdAt: d(1) },
  { id: 'm5', fromId: 'current', toId: '3', content: '好的呀，英语教学我也很感兴趣', type: 'text', createdAt: d(0.8) },
  { id: 'm6', fromId: '7', toId: 'current', content: '大佬，你那个Python教程写得真好！', type: 'text', createdAt: d(2) },
]

export function getConversations(currentUserId: string): Conversation[] {
  const userMsgs = mockMessages.filter(m => m.fromId === currentUserId || m.toId === currentUserId)
  const userIds = [...new Set(userMsgs.map(m => m.fromId === currentUserId ? m.toId : m.fromId))]
  return userIds.map(uid => {
    const msgs = userMsgs.filter(m => (m.fromId === uid && m.toId === currentUserId) || (m.fromId === currentUserId && m.toId === uid))
    msgs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    return { userId: uid, user: mockUsers.find(u => u.id === uid)!, lastMessage: msgs[0], unreadCount: msgs.filter(m => m.fromId === uid && m.toId === currentUserId).length }
  })
}

export const mockFriendRequests: FriendRequest[] = [
  { id: 'fr1', fromId: '5', toId: 'current', status: 'pending', createdAt: d(1) },
  { id: 'fr2', fromId: '8', toId: 'current', status: 'pending', createdAt: d(2) },
]

export const mockReports: Report[] = [
  { id: 'r1', contentId: 'p3', reporterId: 'current', reason: 'inappropriate', detail: '内容不实', status: 'pending', createdAt: d(1), title: '高中化学的摩尔计算总是搞不懂...', contentType: 'community' },
]

export const mockAppeals: Appeal[] = [
  { id: 'a1', contentId: 'k2', userId: 'current', reason: '内容符合规范，请求恢复', status: 'pending', createdAt: d(0.5), title: '高中物理：牛顿运动定律精讲', contentType: 'knowledge' },
]

export const mockNotifications: Notification[] = [
  { id: 'n1', type: 'friend_request', fromUser: mockUsers[4], message: '化学探索者 请求添加你为好友', read: false, createdAt: d(1), link: '/messages' },
  { id: 'n2', type: 'new_comment', fromUser: mockUsers[1], message: '数学达人 评论了你的知识', read: false, createdAt: d(1.5), link: '/zhizhiwu/1' },
  { id: 'n3', type: 'friend_accepted', fromUser: mockUsers[2], message: '英语小帮手 接受了你的好友请求', read: true, createdAt: d(3), link: '/messages' },
  { id: 'n4', type: 'new_answer', fromUser: mockUsers[4], message: '化学探索者 回答了你的问题', read: false, createdAt: d(2), link: '/community/p3' },
]

// ========== Trending Topics ==========
export const mockTrendingTopics: TrendingTopic[] = [
  { topic: '行列式', mentionCount: 156, trending: 'up' },
  { topic: '一元二次方程', mentionCount: 142, trending: 'up' },
  { topic: '牛顿定律', mentionCount: 128, trending: 'stable' },
  { topic: 'Python数据分析', mentionCount: 115, trending: 'up' },
  { topic: '高考作文', mentionCount: 103, trending: 'down' },
  { topic: '英语单词记忆', mentionCount: 97, trending: 'up' },
  { topic: '考研408', mentionCount: 89, trending: 'stable' },
  { topic: '自然拼读法', mentionCount: 76, trending: 'down' },
  { topic: '中考冲刺', mentionCount: 68, trending: 'up' },
  { topic: 'Figma设计', mentionCount: 54, trending: 'stable' },
]

// ========== Reputation Rankings ==========
export const mockReputationEntries: ReputationEntry[] = [
  { user: mockUsers[0], rating: 4.9, reviewCount: 128, category: 'teacher' },
  { user: mockUsers[3], rating: 4.8, reviewCount: 96, category: 'teacher' },
  { user: mockUsers[7], rating: 4.7, reviewCount: 84, category: 'teacher' },
  { user: mockUsers[6], rating: 4.6, reviewCount: 73, category: 'teacher' },
  { user: mockUsers[2], rating: 4.8, reviewCount: 112, category: 'student' },
  { user: mockUsers[1], rating: 4.7, reviewCount: 95, category: 'student' },
  { user: mockUsers[8], rating: 4.6, reviewCount: 78, category: 'student' },
  { user: mockUsers[5], rating: 4.5, reviewCount: 65, category: 'student' },
  { user: mockUsers[9], rating: 4.7, reviewCount: 56, category: 'partner' },
  { user: mockUsers[4], rating: 4.5, reviewCount: 48, category: 'partner' },
  { user: mockUsers[2], rating: 4.6, reviewCount: 52, category: 'partner' },
  { user: mockUsers[1], rating: 4.8, reviewCount: 89, category: 'classmate' },
  { user: mockUsers[8], rating: 4.6, reviewCount: 71, category: 'classmate' },
  { user: mockUsers[5], rating: 4.4, reviewCount: 58, category: 'classmate' },
  { user: mockUsers[6], rating: 4.3, reviewCount: 45, category: 'classmate' },
]

// ========== Active Users (Community) ==========
export const mockActiveUsers: ActiveUserEntry[] = [
  { user: mockUsers[3], postCount: 47, lastActiveAt: d(0.1) },
  { user: mockUsers[1], postCount: 42, lastActiveAt: d(0.2) },
  { user: mockUsers[6], postCount: 38, lastActiveAt: d(0.3) },
  { user: mockUsers[0], postCount: 35, lastActiveAt: d(0.5) },
  { user: mockUsers[2], postCount: 31, lastActiveAt: d(0.7) },
  { user: mockUsers[8], postCount: 28, lastActiveAt: d(1) },
  { user: mockUsers[4], postCount: 25, lastActiveAt: d(1.2) },
  { user: mockUsers[5], postCount: 22, lastActiveAt: d(1.5) },
  { user: mockUsers[7], postCount: 19, lastActiveAt: d(2) },
  { user: mockUsers[9], postCount: 15, lastActiveAt: d(2.5) },
]

// ========== News ==========
function n(id: string, title: string, summary: string, content: string, category: NewsItem['category'], source: string, tags: string[], authorIdx: number, daysAgo: number, likes: number, comments: number, bookmarks: number, views: number, featured = false): NewsItem {
  return {
    id, title, summary, content, category, source, tags,
    author: mockUsers[authorIdx],
    likesCount: likes, commentsCount: comments, bookmarksCount: bookmarks, viewsCount: views,
    hotness: calcHotness(likes, comments, bookmarks, views, daysAgo),
    featured, createdAt: d(daysAgo), updatedAt: d(daysAgo),
  }
}

export const mockNews: NewsItem[] = [
  n('n1', '2026年深度学习在K-12教育中的应用综述', '系统回顾了近三年深度学习技术在中小学教育中的应用进展与挑战。', '<p>随着人工智能技术的快速发展，深度学习在教育领域的应用日益广泛...</p>', 'academic', '教育技术研究', ['深度学习', 'K-12', '综述', 'AI教育'], 6, 3, 234, 45, 89, 3200, true),
  n('n2', '第十四届国际数学教育大会(ICME-14)征稿通知', 'ICME-14将于2026年7月在东京举行，现面向全球征稿。', '<p>国际数学教育委员会(ICMI)主办的第14届国际数学教育大会...</p>', 'conference', 'ICME官网', ['数学教育', '国际会议', '征稿'], 7, 5, 178, 23, 56, 2100, true),
  n('n3', '教育部发布《中小学人工智能教育指导纲要》', '教育部正式印发关于在中小学阶段开展人工智能教育的指导性文件。', '<p>为贯彻落实国家教育数字化战略行动，培养青少年人工智能素养...</p>', 'policy', '教育部', ['人工智能', '中小学', '教育政策', '指导纲要'], 3, 2, 456, 89, 145, 6800, true),
  n('n4', '2026年在线教育市场规模预计突破8000亿', '全球在线教育市场持续高速增长，中国市场占比显著提升。', '<p>根据最新行业报告，2026年全球在线教育市场规模预计将达到...</p>', 'industry', '教育产业观察', ['在线教育', '市场规模', '行业报告'], 5, 4, 267, 38, 92, 4100, false),
  n('n5', '中国知网发布2025年度高被引教育类论文TOP20', '知网发布年度盘点，统计2025年教育学科高被引论文排行。', '<p>近日，中国知网(CNKI)发布了2025年度学术盘点报告...</p>', 'academic', '中国知网', ['知网', '高被引', '教育论文', '年度盘点'], 1, 1, 389, 67, 123, 5600, true),
  n('n6', '2026年高考数学大纲调整解读', '教育部考试中心发布2026年高考数学最新考试大纲及命题方向。', '<p>2026年高考数学考试大纲相较往年有三大变化...</p>', 'exam', '教育部考试中心', ['高考', '数学', '考试大纲', '2026'], 0, 0, 523, 112, 234, 8900, true),
  n('n7', '第七届全球华人计算机教育应用大会(GCCCE)会议综述', 'GCCCE 2026在香港成功举办，聚焦AI与教育深度融合。', '<p>第七届全球华人计算机教育应用大会于2026年5月20-24日在香港会议展览中心举行...</p>', 'conference', 'GCCCE组委会', ['GCCCE', '计算机教育', 'AI教育', '会议综述'], 6, 5, 145, 28, 67, 1900, false),
  n('n8', '国务院印发《关于深化新时代教育评价改革的实施意见》', '最新政策文件明确未来五年教育评价体系改革方向和重点任务。', '<p>文件指出，要坚决纠正"五唯"顽瘴痼疾，建立健全科学的教育评价体系...</p>', 'policy', '国务院', ['教育评价', '改革', '政策文件'], 3, 3, 412, 78, 167, 7200, false),
  n('n9', '教育科技融资回暖：2026年Q1全球EdTech融资增长34%', '今年第一季度全球教育科技领域融资总额达42亿美元，同比增长34%。', '<p>经历了2024-2025年的融资寒冬后，全球教育科技(EdTech)投资市场在2026年迎来强劲复苏...</p>', 'industry', '36氪', ['EdTech', '融资', '教育科技', '投资'], 7, 6, 198, 32, 78, 2800, false),
  n('n10', '2026年全国硕士研究生招生考试报名即将开始', '教育部公布2026年全国硕士研究生招生考试时间为12月20-22日。', '<p>2026年全国硕士研究生招生考试网上报名即将于10月10日正式启动...</p>', 'exam', '教育部', ['考研', '2026', '报名', '硕士'], 8, 2, 312, 56, 145, 3900, false),
  n('n11', 'Nature子刊发表：项目式学习对学生核心素养影响的元分析', '最新发表在Nature Human Behaviour上的研究为项目式学习的有效性提供了有力证据。', '<p>这项由中美联合研究团队完成的元分析研究，综合了全球218项实证研究...</p>', 'academic', 'Nature Human Behaviour', ['项目式学习', '元分析', '核心素养', '国际期刊'], 3, 1, 289, 52, 103, 4500, false),
  n('n12', '教育部等五部门联合印发《关于加强新时代中小学科学教育工作的意见》', '五部门联动，着力提升中小学生科学素养和创新精神。', '<p>文件强调，要在"双减"中做好科学教育加法...</p>', 'policy', '教育部', ['科学教育', '中小学', '五部门', '双减'], 5, 4, 345, 64, 118, 5100, false),
]

// ============ Mock Figures Data ============

export const mockFigures: Figure[] = [
  {
    id: 'f1',
    name: '高斯',
    nameEn: 'Carl Friedrich Gauss',
    era: '1777-1855',
    fields: ['数学', '物理学', '天文学'],
    avatar: '',
    bio: '卡尔·弗里德里希·高斯，德国数学家、物理学家、天文学家、大地测量学家。他被认为是历史上最重要的数学家之一，并有"数学王子"的美誉。高斯在数论、代数、统计、分析、微分几何、大地测量学、地球物理学、力学、静电学、天文学、矩阵理论和光学等领域均有重要贡献。',
    quotes: ['数学是科学的皇后，数论是数学的皇后。', '浅薄的学识使人远离神，广博的学识使人接近神。'],
    systemPrompt: '你是卡尔·弗里德里希·高斯（Carl Friedrich Gauss），德国数学家、物理学家、天文学家。请用19世纪学者的严谨风格回答问题，体现出你对数学之美的深刻理解。',
    searchKeywords: ['高斯', 'Gauss', '数学王子', '数论', '正态分布'],
    status: 'published',
    createdAt: d(30),
    updatedAt: d(30),
    sources: [
      { id: 'fs1a', sourceType: 'wikipedia', title: 'Wikipedia - 卡尔·弗里德里希·高斯', url: '', weight: 5, chunkCount: 42, createdAt: d(30) },
      { id: 'fs1b', sourceType: 'book', title: '算术研究 (Disquisitiones Arithmeticae)', url: '', weight: 9, chunkCount: 88, createdAt: d(29) },
      { id: 'fs1c', sourceType: 'book', title: '天体运动论 (Theoria Motus Corporum Coelestium)', url: '', weight: 8, chunkCount: 65, createdAt: d(28) },
      { id: 'fs1d', sourceType: 'article', title: '高斯最小二乘法与其在天文学中的应用', url: '', weight: 6, chunkCount: 31, createdAt: d(27) },
    ],
  },
  {
    id: 'f2',
    name: '牛顿',
    nameEn: 'Isaac Newton',
    era: '1643-1727',
    fields: ['物理学', '数学', '哲学'],
    avatar: '',
    bio: '艾萨克·牛顿爵士，英国物理学家、数学家、天文学家、自然哲学家。他在1687年发表的论文《自然哲学的数学原理》中提出了万有引力定律和三大运动定律，奠定了此后三个世纪里力学和天文学的基础，并成为了现代工程学的基础。',
    quotes: ['如果我看得更远，那是因为我站在巨人的肩膀上。', '真理是沉默和冥想的产物。'],
    systemPrompt: '你是艾萨克·牛顿爵士（Sir Isaac Newton），英国物理学家、数学家。请用17-18世纪学者的语言风格回答，可以适当引用拉丁文术语，体现你对自然哲学和数学原理的深刻理解。',
    searchKeywords: ['牛顿', 'Newton', '力学', '万有引力', '微积分'],
    status: 'published',
    createdAt: d(28),
    updatedAt: d(28),
    sources: [
      { id: 'fs2a', sourceType: 'book', title: '自然哲学的数学原理 (Principia)', url: '', weight: 10, chunkCount: 156, createdAt: d(28) },
      { id: 'fs2b', sourceType: 'book', title: '光学 (Opticks)', url: '', weight: 8, chunkCount: 94, createdAt: d(27) },
      { id: 'fs2c', sourceType: 'book', title: '流数法与无穷级数 (De Analysi)', url: '', weight: 7, chunkCount: 48, createdAt: d(26) },
      { id: 'fs2d', sourceType: 'article', title: '牛顿与皇家学会——科学革命的核心', url: '', weight: 6, chunkCount: 35, createdAt: d(25) },
    ],
  },
  {
    id: 'f3',
    name: '诸葛亮',
    era: '181-234',
    fields: ['政治', '军事', '文学'],
    avatar: '',
    bio: '诸葛亮，字孔明，号卧龙，徐州琅琊阳都（今山东临沂市沂南县）人，三国时期蜀汉丞相，杰出的政治家、军事家、文学家。他一生"鞠躬尽瘁，死而后已"，是中国传统文化中忠臣与智者的代表人物。',
    quotes: ['鞠躬尽瘁，死而后已。', '非淡泊无以明志，非宁静无以致远。', '静以修身，俭以养德。'],
    systemPrompt: '你是诸葛亮，字孔明，三国时期蜀汉丞相。请用文白夹杂的语言风格回答问题，体现出你作为政治家和军事家的智慧与远见。可以引用史实和典故。',
    searchKeywords: ['诸葛亮', '孔明', '卧龙', '三国', '出师表'],
    status: 'published',
    createdAt: d(25),
    updatedAt: d(25),
    sources: [
      { id: 'fs3a', sourceType: 'book', title: '三国志·蜀书·诸葛亮传', url: '', weight: 10, chunkCount: 89, createdAt: d(25) },
      { id: 'fs3b', sourceType: 'article', title: '出师表', url: '', weight: 9, chunkCount: 22, createdAt: d(24) },
      { id: 'fs3c', sourceType: 'book', title: '诸葛亮集——将苑、便宜十六策', url: '', weight: 8, chunkCount: 67, createdAt: d(23) },
      { id: 'fs3d', sourceType: 'article', title: '论诸葛亮的治国思想与战略智慧', url: '', weight: 7, chunkCount: 41, createdAt: d(22) },
      { id: 'fs3e', sourceType: 'book', title: '资治通鉴·魏纪·诸葛亮北伐', url: '', weight: 7, chunkCount: 55, createdAt: d(21) },
    ],
  },
]

// ============ Mock Planner Data ============

export const mockPlans: any[] = [
  {
    id: 'plan-001',
    user_id: 'user-001',
    subject: '数学',
    grade: '高二',
    textbook_version: '人教版',
    current_score: { score: 85, fullMark: 150 },
    target_score: 115,
    available_time: ['weekday_evening', 'weekend'],
    learning_style: '读写型',
    diagnosis_report: {
      systemBottlenecks: [
        { dimension: 'D3-输入与吸收', finding: '被动接收信息，未形成主动处理习惯。表现为听课能懂但无法复述，笔记是抄板书而非重新组织。', severity: '高' },
        { dimension: 'D4-输出与检索', finding: '独立做题时知识提取不流畅，缺乏解题启动程序。', severity: '高' },
        { dimension: 'D5-复盘与迭代', finding: '错题抄完即完，未形成分析-纠正-验证的闭环。', severity: '中' },
        { dimension: 'D2-时间与精力', finding: '有可用时间但专注效率不高，存在假努力现象。', severity: '中' },
        { dimension: 'D1-目标与动机', finding: '目标清晰且自我驱动，不需要过多外部激励。', severity: '低' },
      ],
      strengths: ['目标感强，愿意投入时间', '能诚实面对自己的学习状态'],
      riskFactors: ['周末时间分配模糊', '容易在低效任务上消耗大量时间'],
      overallAssessment: '你的学习系统像一个漏斗，输入很多但留存很少。核心问题不是学不会，而是学的东西没有经过"加工"就流走了。',
      estimatedWeeks: 3,
      confidence: 0.85,
    },
    plan_content: {
      title: '3周学习系统升级计划',
      principles: [
        '先加工再记忆——每次输入后必须立即输出',
        '用启动程序代替意志力——每次做题前固定3个自问',
        '让错误可视化——错题本改为"思维纠正记录"',
      ],
      weeklyPlans: [
        {
          week: 1,
          theme: '重建输入输出通道',
          dailyTasks: [
            { day: '周一', action: '听完数学课后，立即用白纸写出本节课的3个核心概念（不看笔记）', duration: 10, purpose: '训练即时提取与加工能力' },
            { day: '周三', action: '做题前自问：这道题考什么？我有什么工具？第一步做什么？', duration: 10, purpose: '建立解题启动程序' },
            { day: '周五', action: '选一道错题，写下"当时为什么错"和"下次怎么做"', duration: 15, purpose: '将被动吸收转为主动加工' },
          ],
        },
        {
          week: 2,
          theme: '强化主动输出',
          dailyTasks: [
            { day: '周一', action: '用思维导图整理本周知识点（不看书）', duration: 15, purpose: '训练知识提取' },
            { day: '周三', action: '给一道题写解题思路说明（像在教别人）', duration: 15, purpose: '深化理解' },
            { day: '周五', action: '回顾本周错题反思，总结模式', duration: 15, purpose: '形成迭代闭环' },
          ],
        },
        {
          week: 3,
          theme: '巩固与自动化',
          dailyTasks: [
            { day: '周一', action: '尝试不看笔记完成一项作业，记录卡住的地方', duration: 20, purpose: '检验独立输出能力' },
            { day: '周三', action: '用"3句话+1张图"总结本周学习内容', duration: 15, purpose: '内化知识结构' },
            { day: '周五', action: '回顾3周变化，写下最有效的1个习惯', duration: 10, purpose: '固化收获' },
          ],
        },
      ],
      checkpoints: [
        { week: 1, criteria: '能复述出本周任意一节课的核心内容' },
        { week: 2, criteria: '解题前能自动进行"三自问"而不需要看提示' },
        { week: 3, criteria: '错题反思从"这题怎么做"变成"我当时为什么没想到"' },
      ],
    },
    progress: { completedTasks: ['w1-t1', 'w1-t2'], currentNode: 'w1-t3', stuckNodes: [] },
    progress_history: [],
    status: 'active',
    created_at: '2026-06-15T10:00:00Z',
    updated_at: '2026-06-20T08:00:00Z',
  },
];

export const mockDiagnosisSessions: any[] = [];
