export interface EducationPlatform {
  id: string
  name: string
  category: 'online-course' | 'textbook' | 'library' | 'academic' | 'tools'
  categoryLabel: string
  url: string
  description: string
  logo?: string
  isOfficial: boolean
  isFree: boolean
}

export const CATEGORIES = [
  { value: 'all', label: '全部' },
  { value: 'online-course', label: '网课平台' },
  { value: 'textbook', label: '电子教材' },
  { value: 'library', label: '数字图书馆' },
  { value: 'academic', label: '学术资源' },
  { value: 'tools', label: '学习工具' },
] as const

export type CategoryValue = (typeof CATEGORIES)[number]['value']

export const EDUCATION_PLATFORMS: EducationPlatform[] = [
  // ── 网课平台 ──
  {
    id: 'smartedu',
    name: '国家中小学智慧教育平台',
    category: 'online-course',
    categoryLabel: '网课平台',
    url: 'https://basic.smartedu.cn/',
    description: '教育部官方平台，涵盖全学科资源，适配多版本教材，完全免费',
    logo: '/logos/smartedu.png',
    isOfficial: true,
    isFree: true,
  },
  {
    id: 'khanacademy',
    name: 'Khan Academy（可汗学院）',
    category: 'online-course',
    categoryLabel: '网课平台',
    url: 'https://www.khanacademy.org/',
    description: '全球知名非营利教育平台，数学、科学、编程等免费课程，支持多语言',
    logo: '/logos/khanacademy.png',
    isOfficial: false,
    isFree: true,
  },
  {
    id: 'xuetangx',
    name: '学堂在线',
    category: 'online-course',
    categoryLabel: '网课平台',
    url: 'https://www.xuetangx.com/',
    description: '清华大学发起的慕课平台，汇聚国内外顶尖高校课程，可获认证证书',
    logo: '/logos/xuetangx.png',
    isOfficial: false,
    isFree: false,
  },
  {
    id: 'coursera',
    name: 'Coursera',
    category: 'online-course',
    categoryLabel: '网课平台',
    url: 'https://www.coursera.org/',
    description: '全球最大在线学习平台之一，与斯坦福、耶鲁、谷歌合作，支持中文字幕',
    isOfficial: false,
    isFree: false,
  },

  // ── 电子教材 ──
  {
    id: 'pep',
    name: '人民教育出版社',
    category: 'textbook',
    categoryLabel: '电子教材',
    url: 'https://www.pep.com.cn/',
    description: '中国最权威教材出版机构，提供小初高全学科电子版教材和配套资源',
    logo: '/logos/pep.png',
    isOfficial: true,
    isFree: true,
  },
  {
    id: 'smartedu-main',
    name: '国家智慧教育公共服务平台',
    category: 'textbook',
    categoryLabel: '电子教材',
    url: 'https://www.smartedu.cn/',
    description: '教育部统筹建设的综合性平台，聚合全学段教材、课程、研修资源',
    logo: '/logos/smartedu-main.png',
    isOfficial: true,
    isFree: true,
  },
  {
    id: 'dzkbw',
    name: '电子课本网',
    category: 'textbook',
    categoryLabel: '电子教材',
    url: 'http://www.dzkbw.com/',
    description: '专注中小学各版本电子课本在线阅读和下载，版本齐全',
    logo: '/logos/dzkbw.png',
    isOfficial: false,
    isFree: true,
  },
  {
    id: 'ecnupress',
    name: '华东师范大学出版社',
    category: 'textbook',
    categoryLabel: '电子教材',
    url: 'https://www.ecnupress.com.cn/',
    description: '知名高校出版社，教育学、心理学、数学等领域权威电子版图书',
    logo: '/logos/ecnupress.png',
    isOfficial: false,
    isFree: false,
  },

  // ── 数字图书馆 ──
  {
    id: 'nlc',
    name: '中国国家数字图书馆',
    category: 'library',
    categoryLabel: '数字图书馆',
    url: 'https://www.nlc.cn/',
    description: '国家图书馆数字服务平台，海量电子图书、古籍、期刊、音视频资源',
    logo: '/logos/nlc.png',
    isOfficial: true,
    isFree: true,
  },
  {
    id: 'sslibrary',
    name: '超星数字图书馆',
    category: 'library',
    categoryLabel: '数字图书馆',
    url: 'https://www.sslibrary.com/',
    description: '国内最大中文数字图书馆之一，数百万册电子图书，支持文献传递',
    isOfficial: false,
    isFree: false,
  },
  {
    id: 'chineseall',
    name: '书香中国',
    category: 'library',
    categoryLabel: '数字图书馆',
    url: 'https://www.chineseall.com/',
    description: '中文在线数字阅读平台，海量电子图书、有声读物、数字期刊',
    logo: '/logos/chineseall.png',
    isOfficial: false,
    isFree: false,
  },
  {
    id: 'wdl',
    name: '世界数字图书馆',
    category: 'library',
    categoryLabel: '数字图书馆',
    url: 'https://www.wdl.org/',
    description: '联合国教科文组织项目，各国图书馆珍贵文献、地图、手稿数字化资源',
    isOfficial: false,
    isFree: true,
  },

  // ── 学术资源 ──
  {
    id: 'cnki',
    name: '中国知网（CNKI）',
    category: 'academic',
    categoryLabel: '学术资源',
    url: 'https://www.cnki.net/',
    description: '中国最大学术文献数据库，期刊、博硕士论文、会议论文全文资源',
    logo: '/logos/cnki.png',
    isOfficial: true,
    isFree: false,
  },
  {
    id: 'wanfang',
    name: '万方数据',
    category: 'academic',
    categoryLabel: '学术资源',
    url: 'https://www.wanfangdata.com.cn/',
    description: '国内领先学术资源平台，期刊、学位论文、专利、标准检索下载',
    logo: '/logos/wanfang.png',
    isOfficial: false,
    isFree: false,
  },
  {
    id: 'baiduxueshu',
    name: '百度学术',
    category: 'academic',
    categoryLabel: '学术资源',
    url: 'https://xueshu.baidu.com/',
    description: '百度学术搜索平台，免费检索国内外文献，提供全文链接和引用分析',
    logo: '/logos/baiduxueshu.png',
    isOfficial: false,
    isFree: true,
  },

  // ── 学习工具 ──
  {
    id: 'chaoxing',
    name: '超星学习通',
    category: 'tools',
    categoryLabel: '学习工具',
    url: 'https://i.chaoxing.com/',
    description: '移动学习平台，课程学习、作业提交、文献管理、知识笔记，多端同步',
    logo: '/logos/chaoxing.png',
    isOfficial: false,
    isFree: false,
  },
  {
    id: 'open163',
    name: '网易公开课',
    category: 'tools',
    categoryLabel: '学习工具',
    url: 'https://open.163.com/',
    description: '免费公开课平台，汇集国内外顶尖大学课程视频，全部免费观看',
    logo: '/logos/open163.png',
    isOfficial: false,
    isFree: true,
  },
  {
    id: 'zhihu',
    name: '知乎',
    category: 'tools',
    categoryLabel: '学习工具',
    url: 'https://www.zhihu.com/',
    description: '中文最大知识问答社区，各领域专业人士见解和经验分享',
    isOfficial: false,
    isFree: true,
  },
]
