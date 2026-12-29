import { http, HttpResponse, delay } from 'msw'
import {
  mockKnowledge, mockComments, mockUsers, mockCommunityPosts,
  mockMessages, mockFriendRequests, mockNotifications,
  mockBookmarkedIds, mockLikedItems,
  mockTrendingTopics, mockReputationEntries, mockActiveUsers,
  mockNews, mockReports, mockAppeals,
  mockFigures,
  getConversations,
} from '../data'
import type { KnowledgeItem, CommunityPost, NewsItem, Message, FriendRequest, Comment, SortMode, TimeFilter, CollaborationType, Figure, FigureSource } from '@/types'
import { plannerHandlers } from './planner'

// ---- localStorage persistence for figures (survives page refresh) ----
const FIGURES_STORAGE_KEY = 'hui-mock-figures'
function loadFigures(): Figure[] {
  try {
    const raw = localStorage.getItem(FIGURES_STORAGE_KEY)
    if (raw) return JSON.parse(raw) as Figure[]
  } catch { /* corrupted, fall through */ }
  return [...mockFigures]
}
function saveFigures(figures: Figure[]) {
  try { localStorage.setItem(FIGURES_STORAGE_KEY, JSON.stringify(figures)) } catch { /* quota exceeded */ }
}
let figures = loadFigures()

// Simulate AI enrichment: fills in fields, quotes, systemPrompt for a figure
function mockEnrichFigure(figure: Figure) {
  const enrichmentData: Record<string, Partial<Figure>> = {
    '高斯': {
      fields: ['数学', '物理学', '天文学'],
      quotes: ['数学是科学的皇后，数论是数学的皇后。', '浅薄的学识使人远离神，广博的学识使人接近神。', '大自然，你是我的女神，我愿意服从你的规律。'],
      systemPrompt: '你是卡尔·弗里德里希·高斯（Carl Friedrich Gauss），德国数学家、物理学家、天文学家。请用19世纪学者的严谨风格回答问题，体现出你对数学之美的深刻理解。',
      searchKeywords: ['高斯', 'Gauss', '数学王子', '数论', '正态分布', '最小二乘法', '算术研究', '天体运动'],
    },
    '牛顿': {
      fields: ['物理学', '数学', '哲学', '天文学'],
      quotes: ['如果我看得更远，那是因为我站在巨人的肩膀上。', '真理是沉默和冥想的产物。', '柏拉图是我的朋友，亚里士多德是我的朋友，但我最好的朋友是真理。'],
      systemPrompt: '你是艾萨克·牛顿爵士（Sir Isaac Newton），英国物理学家、数学家。请用17-18世纪学者的语言风格回答，可以适当引用拉丁文术语，体现你对自然哲学和数学原理的深刻理解。',
      searchKeywords: ['牛顿', 'Newton', '力学', '万有引力', '微积分', '流数法', '光学', 'Principia'],
    },
    '诸葛亮': {
      fields: ['政治', '军事', '文学'],
      quotes: ['鞠躬尽瘁，死而后已。', '非淡泊无以明志，非宁静无以致远。', '静以修身，俭以养德。', '夫君子之行，静以修身，俭以养德。'],
      systemPrompt: '你是诸葛亮，字孔明，三国时期蜀汉丞相。请用文白夹杂的语言风格回答问题，体现出你作为政治家和军事家的智慧与远见。可以引用史实和典故。',
      searchKeywords: ['诸葛亮', '孔明', '卧龙', '三国', '出师表', '蜀汉', '北伐', '木牛流马'],
    },
  }

  const enrichment = enrichmentData[figure.name]
  if (enrichment) {
    if (!figure.fields || figure.fields.length === 0) figure.fields = enrichment.fields || []
    if (!figure.quotes || figure.quotes.length === 0) figure.quotes = enrichment.quotes || []
    if (!figure.systemPrompt) figure.systemPrompt = enrichment.systemPrompt || ''
    if (!figure.searchKeywords || figure.searchKeywords.length <= 1) figure.searchKeywords = enrichment.searchKeywords || []
    figure.updatedAt = new Date().toISOString()
  } else {
    // Generic enrichment for unknown figures
    if (!figure.fields || figure.fields.length === 0) figure.fields = ['哲学']
    if (!figure.quotes || figure.quotes.length === 0) figure.quotes = ['学无止境。', '真理需要时间来证明。']
    if (!figure.systemPrompt) figure.systemPrompt = `你是${figure.name}，一位历史人物。请基于你的知识和时代背景回答问题，语言要有历史感和文化底蕴。`
    if (!figure.searchKeywords || figure.searchKeywords.length <= 1) figure.searchKeywords = [figure.name]
    figure.updatedAt = new Date().toISOString()
  }
}

const collaborationTypes: CollaborationType[] = ['find_teacher', 'find_student', 'find_classmate', 'find_partner']
let news = [...mockNews]

let knowledge = [...mockKnowledge]
let comments = [...mockComments]
let communityPosts = [...mockCommunityPosts]
let messages = [...mockMessages]
let friendRequests = [...mockFriendRequests]
let notifications = [...mockNotifications]
let bookmarkedIds = new Set(mockBookmarkedIds)
let likedItems = [...mockLikedItems]

function applySortAndTime<T extends { createdAt: string; hotness: number }>(
  items: T[], sort: SortMode, time: TimeFilter
): T[] {
  const now = Date.now()
  let result = [...items]
  if (time === 'today') result = result.filter(i => now - new Date(i.createdAt).getTime() < 86400000)
  else if (time === 'week') result = result.filter(i => now - new Date(i.createdAt).getTime() < 7 * 86400000)
  else if (time === 'month') result = result.filter(i => now - new Date(i.createdAt).getTime() < 30 * 86400000)
  else if (time === '3months') result = result.filter(i => now - new Date(i.createdAt).getTime() < 90 * 86400000)
  if (sort === 'hotness') result.sort((a, b) => b.hotness - a.hotness)
  else if (sort === 'newest') result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  else if (sort === 'oldest') result.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
  return result
}

export const handlers = [

  // ========== Auth ==========
  http.post('/api/auth/login', async ({ request }) => {
    await delay(300)
    const { username } = await request.json() as { username: string; password: string }
    const user = mockUsers.find(u => u.username === username)
    if (!user) return HttpResponse.json({ error: '用户不存在' }, { status: 401 })
    return HttpResponse.json({ token: 'mock-token-xxx', user })
  }),

  // ========== Figures ==========
  http.get('/api/figures', async ({ request }) => {
    await delay(200)
    const url = new URL(request.url)
    const field = url.searchParams.get('field')
    const era = url.searchParams.get('era')
    const search = url.searchParams.get('search')?.toLowerCase()
    const page = parseInt(url.searchParams.get('page') || '1')
    const limit = parseInt(url.searchParams.get('limit') || '20')

    let result = [...figures].filter(f => f.status === 'published')
    if (field && field !== '全部') result = result.filter(f => f.fields.includes(field))
    if (era && era !== '全部') result = result.filter(f => (f.era || '').includes(era))
    if (search) result = result.filter(f => f.name.toLowerCase().includes(search) || (f.nameEn || '').toLowerCase().includes(search))

    const total = result.length
    const start = (page - 1) * limit
    return HttpResponse.json({ items: result.slice(start, start + limit), total })
  }),

  http.get('/api/figures/:id', async ({ params }) => {
    await delay(150)
    const figure = figures.find(f => f.id === params.id)
    if (!figure) return HttpResponse.json({ error: '名人不存在' }, { status: 404 })
    // Build mock knowledge entries from figures' source data
    const knowledgeEntries = (figure.sources || []).map((s, i) => ({
      contentId: `k-fig-${figure.id}-${i}`,
      title: s.title || `${figure.name}著作`,
      summary: `关于${figure.name}的${s.sourceType === 'book' ? '书籍' : '资料'}，已向量索引为知识片段供AI对话使用。`,
      sourceTypeLabel: s.sourceType === 'wikipedia' ? '百科' : s.sourceType === 'book' ? '书籍' : '文章',
      likesCount: Math.floor(Math.random() * 50),
      viewsCount: Math.floor(Math.random() * 500) + 100,
      createdAt: s.createdAt || figure.createdAt,
    }))
    return HttpResponse.json({ ...figure, knowledgeEntries })
  }),

  // ---- Figure Chat (MSW mock) ----
  // Per-figure mock conversation store — survives for the page session
  ...(() => {
    const figureConversations: Record<string, { convId: string; messages: Array<{ role: string; content: string }> }> = {}

    // Mock responses keyed by figure persona
    function mockResponse(name: string, userMessage: string): string {
      const personaResponses: Record<string, () => string> = {
        '高斯': () => {
          const replies = [
            `关于"${userMessage.slice(0, 20)}..."这个问题，让我从数学的角度来看。数学是科学的皇后，每一个问题都值得用最严谨的态度去对待。我认为关键是要理解其内在的逻辑结构，就像我在《算术研究》中所展示的那样——通过严格的推导，我们可以从最基本的公理出发，建立起宏伟的数学大厦。`,
            `这让我想起了我在研究数论时的一些思考。数论是最纯粹的数学分支，它的美在于那些看似简单却蕴含深刻真理的命题。我花了数年时间才证明了二次互反律，那段经历教会我：耐心和坚持是通往真理的必经之路。`,
            `有趣的问题。在我的时代，我们需要用更基础的方法来处理这类问题。我建议你从基本原理出发，不要急于求成。正如我常说："宁可少些，但要好些。"深刻理解一个原理，比浅尝辄止地了解十个概念更有价值。`,
          ]
          return replies[Math.floor(Math.random() * replies.length)]
        },
        '牛顿': () => {
          const replies = [
            `关于"${userMessage.slice(0, 20)}..."，在自然哲学的探索中，我始终坚持一个原则：从现象出发，通过归纳法推导出普遍规律。正如我在《原理》中所言："我不杜撰假说（Hypotheses non fingo）。"真理必须建立在观察和实验的基础之上。`,
            `这是一个引人深思的问题。在我的研究中，我发现宇宙的秩序可以通过数学来精确描述。万有引力定律告诉我们，自然界的一切都是相互关联的。如果我看得更远，那是因为我站在巨人的肩膀上——我们要善于借鉴前人的智慧。`,
            `我年轻时曾在伍尔索普庄园独自研究，那段孤独的岁月（annus mirabilis）让我领悟到：真理是沉默和冥想的产物。不要被外界的喧嚣所干扰，静下心来思考，你会发现问题的本质。`,
          ]
          return replies[Math.floor(Math.random() * replies.length)]
        },
        '诸葛亮': () => {
          const replies = [
            `关于"${userMessage.slice(0, 20)}..."，亮以为此事需从长计议。夫为将者，当审时度势、知己知彼。昔先帝三顾臣于草庐之中，咨臣以当世之事。臣观天下大势，深知成事在天，谋事在人。愿君深思熟虑，而后行之。`,
            `此事与治国安邦之理相通。亮尝闻："静以修身，俭以养德。"又曰："非淡泊无以明志，非宁静无以致远。"凡大事者，必先正其心、诚其意。若心浮气躁，纵有千般计策，亦难成事。`,
            `臣鞠躬尽瘁，死而后已——此乃臣之本分。君所问之事，亮以为关键在于用人。善用人者，如臂使指；不善用人者，虽众而无功。昔管仲治齐，选贤任能，国以富强。望君明察。`,
          ]
          return replies[Math.floor(Math.random() * replies.length)]
        },
      }
      const fn = personaResponses[name]
      if (fn) return fn()
      // Generic fallback for any figure
      return `感谢你的问题"${userMessage.slice(0, 30)}..."。作为${name}，我认为这个问题值得深入探讨。每个时代都有其独特的智慧，而我一生致力于探索真理。希望我的回答能给你一些启发，也欢迎你继续提问。`
    }

    return [
      http.post('/api/figures/:id/chat', async ({ params, request }) => {
        await delay(800) // Simulate AI thinking time
        const figure = figures.find(f => f.id === params.id)
        if (!figure) return HttpResponse.json({ error: '名人不存在' }, { status: 404 })
        if (figure.status !== 'published') return HttpResponse.json({ error: '该名人暂未开放对话' }, { status: 404 })

        const { message } = await request.json() as { message: string; conversationId?: string }
        if (!message?.trim()) return HttpResponse.json({ error: '消息不能为空' }, { status: 400 })

        // Get or create conversation for this figure
        if (!figureConversations[figure.id]) {
          figureConversations[figure.id] = {
            convId: `mock-conv-${figure.id}-${Date.now()}`,
            messages: [],
          }
        }
        const conv = figureConversations[figure.id]

        // Generate mock answer
        const answer = mockResponse(figure.name, message)

        // Generate mock citations from figure's sources
        const citations = (figure.sources || []).slice(0, 3).map((s, i) => ({
          sourceTitle: s.title || `${figure.name}著作`,
          sourceId: s.id,
          relevance: 0.9 - i * 0.15,
          excerpt: `关于${figure.name}的${s.sourceType === 'book' ? '学术著作' : '相关资料'}片段内容...`,
        }))

        return HttpResponse.json({
          conversationId: conv.convId,
          answer,
          citations,
          confidence: citations.length > 0 ? 0.75 : 0.4,
        })
      }),

      http.get('/api/figures/:id/conversations', async ({ params }) => {
        await delay(100)
        const conv = figureConversations[params.id as string]
        if (!conv) return HttpResponse.json([])
        const figure = figures.find(f => f.id === params.id)
        return HttpResponse.json([{
          id: conv.convId,
          title: figure ? `与${figure.name}的对话` : '对话',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }])
      }),
    ]
  })(),

  // Admin figures
  http.get('/api/admin/figures', async () => {
    await delay(150)
    return HttpResponse.json(figures.map(f => ({
      ...f,
      sourceCount: (f.sources || []).length,
      chunkCount: (f.sources || []).reduce((sum, s) => sum + (s.chunkCount || 0), 0),
    })))
  }),

  http.get('/api/admin/figures/:id', async ({ params }) => {
    await delay(150)
    const figure = figures.find(f => f.id === params.id)
    if (!figure) return HttpResponse.json({ error: '名人不存在' }, { status: 404 })
    return HttpResponse.json(figure)
  }),

  http.post('/api/admin/figures', async ({ request }) => {
    await delay(300)
    const body = await request.json() as Record<string, unknown>
    const newFigure: Figure = {
      id: `f${figures.length + 1}`,
      name: (body.name as string) || '',
      nameEn: body.name_en as string | undefined,
      era: body.era as string | undefined,
      fields: (body.fields as string[]) || [],
      avatar: body.avatar as string | undefined,
      bio: body.bio as string | undefined,
      quotes: (body.quotes as string[]) || [],
      systemPrompt: body.system_prompt as string | undefined,
      searchKeywords: (body.search_keywords as string[]) || [],
      status: (body.status as Figure['status']) || 'draft',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      sources: [],
    }
    figures.unshift(newFigure)
    saveFigures(figures)
    return HttpResponse.json(newFigure, { status: 201 })
  }),

  http.put('/api/admin/figures/:id', async ({ request, params }) => {
    await delay(200)
    const body = await request.json() as Record<string, unknown>
    const idx = figures.findIndex(f => f.id === params.id)
    if (idx === -1) return HttpResponse.json({ error: '名人不存在' }, { status: 404 })
    if (body.name !== undefined) figures[idx].name = body.name as string
    if (body.name_en !== undefined) figures[idx].nameEn = body.name_en as string
    if (body.era !== undefined) figures[idx].era = body.era as string
    if (body.fields !== undefined) figures[idx].fields = body.fields as string[]
    if (body.bio !== undefined) figures[idx].bio = body.bio as string
    if (body.status !== undefined) figures[idx].status = body.status as Figure['status']
    figures[idx].updatedAt = new Date().toISOString()
    saveFigures(figures)
    return HttpResponse.json({ ok: true })
  }),

  http.delete('/api/admin/figures/:id', async ({ params }) => {
    await delay(200)
    const idx = figures.findIndex(f => f.id === params.id)
    if (idx === -1) return HttpResponse.json({ error: '名人不存在' }, { status: 404 })
    figures.splice(idx, 1)
    saveFigures(figures)
    return HttpResponse.json({ ok: true })
  }),

  http.post('/api/admin/figures/:id/sources', async ({ request, params }) => {
    await delay(300)
    const body = await request.json() as { source_type: string; title?: string; url?: string; raw_text: string; weight?: number }
    const figure = figures.find(f => f.id === params.id)
    if (!figure) return HttpResponse.json({ error: '名人不存在' }, { status: 404 })
    if (!figure.sources) figure.sources = []
    const source: FigureSource = {
      id: `fs-${Date.now()}`,
      sourceType: (body.source_type as FigureSource['sourceType']) || 'manual',
      title: body.title,
      url: body.url,
      weight: body.weight || 5,
      chunkCount: 0,
      createdAt: new Date().toISOString(),
    }
    figure.sources.push(source)
    saveFigures(figures)
    return HttpResponse.json(source, { status: 201 })
  }),

  http.post('/api/admin/figures/:id/crawl', async ({ params }) => {
    await delay(200)
    const figure = figures.find(f => f.id === params.id)
    if (!figure) return HttpResponse.json({ error: '名人不存在' }, { status: 404 })
    // Simulate crawl: add a mock source if none exist yet
    if (!figure.sources) figure.sources = []
    const existingTitles = figure.sources.map(s => s.title)
    if (!existingTitles.some(t => t?.includes('Wikipedia'))) {
      figure.sources.push({
        id: `fs-wiki-${Date.now()}`,
        sourceType: 'wikipedia',
        title: `Wikipedia - ${figure.name}`,
        url: '',
        weight: 5,
        chunkCount: Math.floor(Math.random() * 60) + 20,
        createdAt: new Date().toISOString(),
      })
    }
    // Trigger mock enrichment
    setTimeout(() => {
      if (!figure.fields || figure.fields.length === 0 || !figure.quotes || figure.quotes.length === 0) {
        mockEnrichFigure(figure)
      }
      saveFigures(figures)
    }, 2000)
    return HttpResponse.json({ message: `开始为「${figure.name}」抓取资料并AI分析，请稍后查看` })
  }),

  http.post('/api/admin/figures/:id/enrich', async ({ params }) => {
    await delay(200)
    const figure = figures.find(f => f.id === params.id)
    if (!figure) return HttpResponse.json({ error: '名人不存在' }, { status: 404 })
    // Simulate AI enrichment
    setTimeout(() => {
      mockEnrichFigure(figure)
      saveFigures(figures)
    }, 1500)
    return HttpResponse.json({ message: `AI 正在为「${figure.name}」分析和丰富资料，请稍后刷新查看` })
  }),

  http.post('/api/admin/figures/:id/publish', async ({ params }) => {
    await delay(200)
    const figure = figures.find(f => f.id === params.id)
    if (!figure) return HttpResponse.json({ error: '名人不存在' }, { status: 404 })
    // Simulate full pipeline: crawl → enrich → publish
    setTimeout(async () => {
      if (!figure.sources || figure.sources.length === 0) {
        figure.sources = []
        figure.sources.push({
          id: `fs-wiki-${Date.now()}`,
          sourceType: 'wikipedia',
          title: `Wikipedia - ${figure.name}`,
          url: '',
          weight: 5,
          chunkCount: Math.floor(Math.random() * 60) + 20,
          createdAt: new Date().toISOString(),
        })
      }
      mockEnrichFigure(figure)
      figure.status = 'published'
      figure.updatedAt = new Date().toISOString()
      saveFigures(figures)
    }, 3000)
    return HttpResponse.json({
      message: `开始为「${figure.name}」执行完整发布流程：抓取资料 → AI 分析 → 发布`,
      stages: ['crawling', 'enriching', 'publishing'],
    })
  }),

  http.post('/api/admin/figures/:id/reindex', async () => {
    await delay(200)
    return HttpResponse.json({ message: '重新索引已开始，请稍后查看' })
  }),

  // ========== Knowledge ==========
  http.get('/api/knowledge', async ({ request }) => {
    await delay(200)
    const url = new URL(request.url)
    const level = url.searchParams.get('level')
    const subject = url.searchParams.get('subject')
    const search = url.searchParams.get('search')?.toLowerCase()
    const sort = (url.searchParams.get('sort') || 'newest') as SortMode
    const time = (url.searchParams.get('time') || 'all') as TimeFilter
    let result = [...knowledge]
    if (level && level !== 'all') result = result.filter(k => k.educationLevel === level)
    if (subject) result = result.filter(k => k.subject === subject)
    if (search) result = result.filter(k => k.title.toLowerCase().includes(search) || k.tags.some(t => t.toLowerCase().includes(search)))
    result = applySortAndTime(result, sort, time)
    const page = parseInt(url.searchParams.get('page') || '1')
    const limit = parseInt(url.searchParams.get('limit') || '12')
    const total = result.length
    const start = (page - 1) * limit
    return HttpResponse.json({ items: result.slice(start, start + limit), total, page, limit })
  }),

  http.get('/api/knowledge/:id', async ({ params }) => {
    await delay(150)
    const item = knowledge.find(k => k.id === params.id)
    if (!item) return HttpResponse.json({ error: 'Not found' }, { status: 404 })
    return HttpResponse.json(item)
  }),

  http.post('/api/knowledge', async ({ request }) => {
    await delay(500)
    const body = await request.json() as Partial<KnowledgeItem>
    const newItem: KnowledgeItem = {
      id: `k${knowledge.length + 1}`,
      title: body.title || '',
      summary: body.summary || '',
      content: body.content || '',
      educationLevel: body.educationLevel || 'junior',
      subject: body.subject || '',
      tags: body.tags || [],
      author: mockUsers[0],
      type: body.type || 'article',
      fileName: body.fileName,
      likesCount: 0, commentsCount: 0, bookmarksCount: 0, viewsCount: 0,
      hotness: 0, featured: false,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    }
    knowledge.unshift(newItem)
    return HttpResponse.json(newItem, { status: 201 })
  }),

  http.post('/api/knowledge/:id/like', async ({ params }) => {
    await delay(100)
    const item = knowledge.find(k => k.id === params.id)
    const existing = likedItems.find(l => l.id === params.id)
    if (existing) {
      likedItems = likedItems.filter(l => l.id !== params.id)
      if (item && item.likesCount > 0) item.likesCount -= 1
      return HttpResponse.json({ ok: true, liked: false })
    }
    likedItems.push({ id: params.id as string, likedAt: new Date().toISOString() })
    if (item) item.likesCount += 1
    return HttpResponse.json({ ok: true, liked: true })
  }),

  http.post('/api/knowledge/:id/bookmark', async ({ params }) => {
    await delay(100)
    const item = knowledge.find(k => k.id === params.id)
    if (bookmarkedIds.has(params.id as string)) {
      bookmarkedIds.delete(params.id as string)
      if (item && item.bookmarksCount > 0) item.bookmarksCount -= 1
      return HttpResponse.json({ ok: true, bookmarked: false })
    }
    bookmarkedIds.add(params.id as string)
    if (item) item.bookmarksCount += 1
    return HttpResponse.json({ ok: true, bookmarked: true })
  }),

  http.get('/api/knowledge/:id/comments', async ({ params }) => {
    await delay(200)
    return HttpResponse.json(comments.filter(c => c.knowledgeId === params.id))
  }),

  http.post('/api/knowledge/:id/comments', async ({ request, params }) => {
    await delay(300)
    const { content, parentId } = await request.json() as { content: string; parentId?: string }
    const newComment: Comment = {
      id: `c${comments.length + 1}`,
      knowledgeId: params.id as string,
      parentId: parentId || null,
      author: mockUsers[0],
      content,
      createdAt: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      userVote: null,
      replies: [],
    }
    comments.push(newComment)
    const item = knowledge.find(k => k.id === params.id)
    if (item) item.commentsCount += 1
    return HttpResponse.json(newComment, { status: 201 })
  }),

  http.post('/api/knowledge/:id/comments/:commentId/vote', async ({ request, params }) => {
    await delay(100)
    const { vote } = await request.json() as { vote: 'up' | 'down' }
    const findAndVote = (clist: Comment[]): boolean => {
      for (const c of clist) {
        if (c.id === params.commentId) {
          const prevVote = c.userVote
          if (prevVote === vote) {
            c.userVote = null
            if (vote === 'up') c.upvotes = Math.max((c.upvotes || 0) - 1, 0)
            else c.downvotes = Math.max((c.downvotes || 0) - 1, 0)
          } else {
            if (prevVote === 'up') c.upvotes = Math.max((c.upvotes || 0) - 1, 0)
            if (prevVote === 'down') c.downvotes = Math.max((c.downvotes || 0) - 1, 0)
            c.userVote = vote
            if (vote === 'up') c.upvotes = (c.upvotes || 0) + 1
            else c.downvotes = (c.downvotes || 0) + 1
          }
          return true
        }
        if (c.replies?.length && findAndVote(c.replies)) return true
      }
      return false
    }
    findAndVote(comments)
    const c = comments.find(x => x.id === params.commentId) ||
              comments.flatMap(x => x.replies).find(x => x.id === params.commentId)
    if (c) {
      return HttpResponse.json({ ok: true, upvotes: c.upvotes, downvotes: c.downvotes, userVote: c.userVote })
    }
    return HttpResponse.json({ error: 'Not found' }, { status: 404 })
  }),

  // ========== Community ==========
  http.get('/api/community', async ({ request }) => {
    await delay(200)
    const url = new URL(request.url)
    const type = url.searchParams.get('type')
    const search = url.searchParams.get('search')?.toLowerCase()
    const sort = (url.searchParams.get('sort') || 'newest') as SortMode
    const time = (url.searchParams.get('time') || 'all') as TimeFilter
    let result = [...communityPosts].filter(p => !collaborationTypes.includes(p.type as CollaborationType))
    if (type && type !== 'all') result = result.filter(p => p.type === type)
    if (search) result = result.filter(p => p.title.toLowerCase().includes(search) || p.tags.some(t => t.toLowerCase().includes(search)))
    result = applySortAndTime(result, sort, time)
    const page = parseInt(url.searchParams.get('page') || '1')
    const limit = parseInt(url.searchParams.get('limit') || '12')
    const total = result.length
    const start = (page - 1) * limit
    return HttpResponse.json({ items: result.slice(start, start + limit), total, page, limit })
  }),

  http.get('/api/community/:id', async ({ params }) => {
    await delay(150)
    const post = communityPosts.find(p => p.id === params.id)
    if (!post) return HttpResponse.json({ error: 'Not found' }, { status: 404 })
    return HttpResponse.json(post)
  }),

  http.post('/api/community', async ({ request }) => {
    await delay(500)
    const body = await request.json() as Partial<CommunityPost>
    const newPost: CommunityPost = {
      id: `p${communityPosts.length + 1}`,
      type: body.type || 'knowledge',
      title: body.title || '',
      content: body.content || '',
      tags: body.tags || [],
      author: mockUsers[0],
      likesCount: 0, commentsCount: 0, viewsCount: 0,
      hotness: 0, featured: false,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    }
    communityPosts.unshift(newPost)
    return HttpResponse.json(newPost, { status: 201 })
  }),

  http.post('/api/community/:id/like', async ({ params }) => {
    await delay(100)
    const post = communityPosts.find(p => p.id === params.id)
    const existing = likedItems.find(l => l.id === params.id)
    if (existing) {
      likedItems = likedItems.filter(l => l.id !== params.id)
      if (post && post.likesCount > 0) post.likesCount -= 1
      return HttpResponse.json({ ok: true, liked: false })
    }
    likedItems.push({ id: params.id as string, likedAt: new Date().toISOString() })
    if (post) post.likesCount += 1
    return HttpResponse.json({ ok: true, liked: true })
  }),

  http.post('/api/community/:id/answer', async ({ request, params }) => {
    await delay(300)
    const { content } = await request.json() as { content: string }
    const answer: CommunityPost = {
      id: `p${communityPosts.length + 1}a`,
      type: 'question', isAnswer: true, parentId: params.id as string,
      title: '', content,
      tags: [], author: mockUsers[0],
      likesCount: 0, commentsCount: 0, viewsCount: 0,
      hotness: 0, featured: false,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    }
    const post = communityPosts.find(p => p.id === params.id)
    if (post) {
      if (!post.answers) post.answers = []
      post.answers.push(answer)
      post.commentsCount += 1
    }
    return HttpResponse.json(answer, { status: 201 })
  }),

  // ========== Bookmarks ==========
  http.get('/api/bookmarks', async ({ request }) => {
    await delay(150)
    const url = new URL(request.url)
    const type = url.searchParams.get('type') || 'knowledge'
    const contentId = url.searchParams.get('content_id')
    if (contentId) {
      const bookmarked = bookmarkedIds.has(contentId)
      return HttpResponse.json(bookmarked ? [{ content_id: contentId }] : [])
    }
    if (type === 'community') {
      return HttpResponse.json(communityPosts.filter(p => bookmarkedIds.has(p.id)))
    }
    return HttpResponse.json(knowledge.filter(k => bookmarkedIds.has(k.id)))
  }),

  http.post('/api/bookmarks/:id', async ({ params }) => {
    await delay(100)
    const id = params.id as string
    if (bookmarkedIds.has(id)) {
      bookmarkedIds.delete(id)
      const kItem = knowledge.find(k => k.id === id)
      if (kItem && kItem.bookmarksCount > 0) kItem.bookmarksCount -= 1
      return HttpResponse.json({ ok: true, bookmarked: false })
    }
    bookmarkedIds.add(id)
    const kItem = knowledge.find(k => k.id === id)
    if (kItem) kItem.bookmarksCount += 1
    return HttpResponse.json({ ok: true, bookmarked: true })
  }),

  http.delete('/api/bookmarks/:id', async ({ params }) => {
    await delay(100)
    bookmarkedIds.delete(params.id as string)
    const kItem = knowledge.find(k => k.id === params.id)
    if (kItem && kItem.bookmarksCount > 0) kItem.bookmarksCount -= 1
    return HttpResponse.json({ bookmarked: false, id: params.id })
  }),

  // ========== Likes ==========
  http.get('/api/likes', async ({ request }) => {
    await delay(150)
    const url = new URL(request.url)
    const contentId = url.searchParams.get('content_id')
    if (contentId) {
      const liked = likedItems.some(l => l.id === contentId)
      return HttpResponse.json(liked ? [{ content_id: contentId }] : [])
    }
    const type = url.searchParams.get('type') || 'knowledge'
    const fiveDaysAgo = Date.now() - 5 * 86400000
    const activeLikes = likedItems.filter(l => new Date(l.likedAt).getTime() > fiveDaysAgo)
    if (type === 'community') {
      return HttpResponse.json(communityPosts.filter(p => activeLikes.some(l => l.id === p.id)))
    }
    return HttpResponse.json(knowledge.filter(k => activeLikes.some(l => l.id === k.id)))
  }),

  http.post('/api/likes/:id', async ({ params }) => {
    await delay(100)
    const id = params.id as string
    const existing = likedItems.find(l => l.id === id)
    if (existing) {
      likedItems = likedItems.filter(l => l.id !== id)
      const kItem = knowledge.find(k => k.id === id)
      if (kItem && kItem.likesCount > 0) kItem.likesCount -= 1
      const post = communityPosts.find(p => p.id === id)
      if (post && post.likesCount > 0) post.likesCount -= 1
      return HttpResponse.json({ ok: true, liked: false })
    }
    likedItems.push({ id, likedAt: new Date().toISOString() })
    const kItem = knowledge.find(k => k.id === id)
    if (kItem) kItem.likesCount += 1
    const post = communityPosts.find(p => p.id === id)
    if (post) post.likesCount += 1
    return HttpResponse.json({ ok: true, liked: true })
  }),

  // ========== Featured ==========
  http.post('/api/knowledge/:id/feature', async ({ params }) => {
    await delay(100)
    const item = knowledge.find(k => k.id === params.id)
    if (item) item.featured = !item.featured
    return HttpResponse.json({ featured: item?.featured, id: params.id })
  }),

  http.post('/api/community/:id/feature', async ({ params }) => {
    await delay(100)
    const post = communityPosts.find(p => p.id === params.id)
    if (post) post.featured = !post.featured
    return HttpResponse.json({ featured: post?.featured, id: params.id })
  }),

  http.get('/api/community/:id/comments', async ({ params }) => {
    await delay(200)
    return HttpResponse.json(comments.filter(c => c.postId === params.id))
  }),

  http.post('/api/community/:id/comments', async ({ request, params }) => {
    await delay(300)
    const { content, parentId } = await request.json() as { content: string; parentId?: string }
    const newComment: Comment = {
      id: `c${comments.length + 1}`,
      postId: params.id as string,
      parentId: parentId || null,
      author: mockUsers[0],
      content,
      createdAt: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      userVote: null,
      replies: [],
    }
    comments.push(newComment)
    return HttpResponse.json(newComment, { status: 201 })
  }),

  http.post('/api/community/:id/comments/:commentId/vote', async ({ request, params }) => {
    await delay(100)
    const { vote } = await request.json() as { vote: 'up' | 'down' }
    const findAndVote = (clist: Comment[]): boolean => {
      for (const c of clist) {
        if (c.id === params.commentId) {
          const prevVote = c.userVote
          if (prevVote === vote) {
            c.userVote = null
            if (vote === 'up') c.upvotes = Math.max((c.upvotes || 0) - 1, 0)
            else c.downvotes = Math.max((c.downvotes || 0) - 1, 0)
          } else {
            if (prevVote === 'up') c.upvotes = Math.max((c.upvotes || 0) - 1, 0)
            if (prevVote === 'down') c.downvotes = Math.max((c.downvotes || 0) - 1, 0)
            c.userVote = vote
            if (vote === 'up') c.upvotes = (c.upvotes || 0) + 1
            else c.downvotes = (c.downvotes || 0) + 1
          }
          return true
        }
        if (c.replies?.length && findAndVote(c.replies)) return true
      }
      return false
    }
    findAndVote(comments)
    const c = comments.find(x => x.id === params.commentId) ||
              comments.flatMap(x => x.replies).find(x => x.id === params.commentId)
    if (c) {
      return HttpResponse.json({ ok: true, upvotes: c.upvotes, downvotes: c.downvotes, userVote: c.userVote })
    }
    return HttpResponse.json({ error: 'Not found' }, { status: 404 })
  }),

  // ========== Messages ==========
  http.get('/api/messages', async ({ request }) => {
    await delay(200)
    const url = new URL(request.url)
    const withUserId = url.searchParams.get('with')
    if (withUserId) {
      const msgs = messages.filter(m =>
        (m.fromId === 'current' && m.toId === withUserId) ||
        (m.fromId === withUserId && m.toId === 'current')
      )
      msgs.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      return HttpResponse.json(msgs)
    }
    return HttpResponse.json(getConversations('current'))
  }),

  http.post('/api/messages', async ({ request }) => {
    await delay(200)
    const { toId, content, type = 'text' } = await request.json() as { toId: string; content: string; type?: 'text' | 'image' }
    const newMsg: Message = {
      id: `m${messages.length + 1}`,
      fromId: 'current', toId, content, type,
      createdAt: new Date().toISOString(),
    }
    messages.push(newMsg)
    return HttpResponse.json(newMsg, { status: 201 })
  }),

  // ========== Friends ==========
  http.get('/api/friends/requests', async () => {
    await delay(200)
    const pending = friendRequests.filter(fr => fr.toId === 'current' && fr.status === 'pending')
    return HttpResponse.json(pending)
  }),

  http.post('/api/friends/request', async ({ request }) => {
    await delay(200)
    const { toId } = await request.json() as { toId: string }
    const newFr: FriendRequest = {
      id: `fr${friendRequests.length + 1}`,
      fromId: 'current', toId, status: 'pending',
      createdAt: new Date().toISOString(),
    }
    friendRequests.push(newFr)
    return HttpResponse.json(newFr, { status: 201 })
  }),

  http.post('/api/friends/request/:id/accept', async ({ params }) => {
    await delay(200)
    const fr = friendRequests.find(f => f.id === params.id)
    if (fr) fr.status = 'accepted'
    return HttpResponse.json({ success: true })
  }),

  http.post('/api/friends/request/:id/reject', async ({ params }) => {
    await delay(200)
    const fr = friendRequests.find(f => f.id === params.id)
    if (fr) fr.status = 'rejected'
    return HttpResponse.json({ success: true })
  }),

  http.get('/api/friends', async () => {
    await delay(150)
    const accepted = friendRequests.filter(fr =>
      (fr.fromId === 'current' || fr.toId === 'current') && fr.status === 'accepted'
    )
    const friendIds = accepted.map(fr => fr.fromId === 'current' ? fr.toId : fr.fromId)
    return HttpResponse.json(mockUsers.filter(u => friendIds.includes(u.id)))
  }),

  // ========== Notifications ==========
  http.get('/api/notifications', async () => {
    await delay(150)
    return HttpResponse.json(notifications)
  }),

  http.post('/api/notifications/read-all', async () => {
    await delay(100)
    notifications.forEach(n => n.read = true)
    return HttpResponse.json({ success: true })
  }),

  // ========== Users ==========
  http.get('/api/users', async ({ request }) => {
    await delay(150)
    const url = new URL(request.url)
    const search = url.searchParams.get('search')?.toLowerCase()
    if (search) {
      return HttpResponse.json(mockUsers.filter(u =>
        u.username.toLowerCase().includes(search) ||
        u.bio.toLowerCase().includes(search) ||
        u.goodAt?.some(s => s.toLowerCase().includes(search))
      ))
    }
    return HttpResponse.json(mockUsers)
  }),

  http.get('/api/users/:id', async ({ params }) => {
    await delay(100)
    const user = mockUsers.find(u => u.id === params.id)
    if (!user) return HttpResponse.json({ error: 'Not found' }, { status: 404 })
    const userKnowledge = knowledge.filter(k => k.author.id === params.id)
    const userPosts = communityPosts.filter(p => p.author.id === params.id)
    return HttpResponse.json({ user, knowledge: userKnowledge, posts: userPosts })
  }),

  http.patch('/api/users/:id', async ({ params, request }) => {
    await delay(200)
    const user = mockUsers.find(u => u.id === params.id)
    if (!user) return HttpResponse.json({ error: 'Not found' }, { status: 404 })
    if (params.id !== 'current') return HttpResponse.json({ error: '只能编辑自己的资料' }, { status: 403 })
    const body = await request.json() as { bio?: string; selfIntro?: string; goodAt?: string[]; avatar?: string }
    if (body.bio !== undefined) user.bio = body.bio
    if (body.selfIntro !== undefined) user.selfIntro = body.selfIntro
    if (body.goodAt !== undefined) user.goodAt = body.goodAt
    if (body.avatar !== undefined) user.avatar = body.avatar
    return HttpResponse.json(user)
  }),

  // ========== Reports & Appeals ==========
  http.get('/api/reports', async () => {
    await delay(150)
    return HttpResponse.json(mockReports)
  }),

  http.get('/api/appeals', async () => {
    await delay(150)
    return HttpResponse.json(mockAppeals)
  }),

  // ========== Trending & Leaderboards ==========
  http.get('/api/trending', async () => {
    await delay(150)
    return HttpResponse.json(mockTrendingTopics)
  }),

  http.get('/api/leaderboard/active', async () => {
    await delay(150)
    return HttpResponse.json(mockActiveUsers)
  }),

  // ========== Collaboration ==========
  http.get('/api/collaboration/reputation', async ({ request }) => {
    await delay(150)
    const url = new URL(request.url)
    const category = url.searchParams.get('category')
    let result = [...mockReputationEntries]
    if (category && category !== 'all') result = result.filter(e => e.category === category)
    result.sort((a, b) => b.rating - a.rating)
    return HttpResponse.json(result)
  }),

  http.get('/api/collaboration', async ({ request }) => {
    await delay(200)
    const url = new URL(request.url)
    const type = url.searchParams.get('type')
    const search = url.searchParams.get('search')?.toLowerCase()
    const sort = (url.searchParams.get('sort') || 'newest') as SortMode
    const time = (url.searchParams.get('time') || 'all') as TimeFilter
    let result = [...communityPosts].filter(p => collaborationTypes.includes(p.type as CollaborationType))
    if (type && type !== 'all') result = result.filter(p => p.type === type)
    if (search) result = result.filter(p => p.title.toLowerCase().includes(search) || p.tags.some(t => t.toLowerCase().includes(search)))
    result = applySortAndTime(result, sort, time)
    return HttpResponse.json(result)
  }),

  http.get('/api/collaboration/reputation/list', async ({ request }) => {
    await delay(150)
    const url = new URL(request.url)
    const category = url.searchParams.get('category')
    let result = [...mockReputationEntries]
    if (category && category !== 'all') result = result.filter(e => e.category === category)
    result.sort((a, b) => b.rating - a.rating)
    return HttpResponse.json(result)
  }),

  // ========== News ==========
  http.get('/api/news', async ({ request }) => {
    await delay(200)
    const url = new URL(request.url)
    const category = url.searchParams.get('category')
    const search = url.searchParams.get('search')?.toLowerCase()
    const sort = (url.searchParams.get('sort') || 'newest') as SortMode
    const time = (url.searchParams.get('time') || 'all') as TimeFilter
    let result = [...news]
    if (category && category !== 'all') result = result.filter(n => n.category === category)
    if (search) result = result.filter(n => n.title.toLowerCase().includes(search) || n.tags.some(t => t.toLowerCase().includes(search)))
    result = applySortAndTime(result, sort, time)
    const page = parseInt(url.searchParams.get('page') || '1')
    const limit = parseInt(url.searchParams.get('limit') || '12')
    const total = result.length
    const start = (page - 1) * limit
    return HttpResponse.json({ items: result.slice(start, start + limit), total, page, limit })
  }),

  http.get('/api/news/:id', async ({ params }) => {
    await delay(150)
    const item = news.find(n => n.id === params.id)
    if (!item) return HttpResponse.json({ error: 'Not found' }, { status: 404 })
    return HttpResponse.json(item)
  }),

  http.post('/api/news', async ({ request }) => {
    await delay(500)
    const body = await request.json() as Partial<NewsItem>
    const newItem: NewsItem = {
      id: `n${news.length + 1}`,
      title: body.title || '',
      summary: body.summary || '',
      content: body.content || '',
      category: body.category || 'academic',
      source: body.source || '',
      tags: body.tags || [],
      author: mockUsers[0],
      likesCount: 0, commentsCount: 0, bookmarksCount: 0, viewsCount: 0,
      hotness: 0, featured: false,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    }
    news.unshift(newItem)
    return HttpResponse.json(newItem, { status: 201 })
  }),

  http.post('/api/news/:id/like', async ({ params }) => {
    await delay(100)
    const item = news.find(n => n.id === params.id)
    const existing = likedItems.find(l => l.id === params.id)
    if (existing) {
      likedItems = likedItems.filter(l => l.id !== params.id)
      if (item && item.likesCount > 0) item.likesCount -= 1
      return HttpResponse.json({ ok: true, liked: false })
    }
    likedItems.push({ id: params.id as string, likedAt: new Date().toISOString() })
    if (item) item.likesCount += 1
    return HttpResponse.json({ ok: true, liked: true })
  }),

  http.get('/api/news/:id/comments', async ({ params }) => {
    await delay(200)
    return HttpResponse.json(comments.filter(c => c.knowledgeId === params.id))
  }),

  http.post('/api/news/:id/comments', async ({ request, params }) => {
    await delay(300)
    const { content, parentId } = await request.json() as { content: string; parentId?: string }
    const newComment: Comment = {
      id: `c${comments.length + 1}`,
      knowledgeId: params.id as string,
      parentId: parentId || null,
      author: mockUsers[0],
      content,
      createdAt: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      userVote: null,
      replies: [],
    }
    comments.push(newComment)
    const item = news.find(n => n.id === params.id)
    if (item) item.commentsCount += 1
    return HttpResponse.json(newComment, { status: 201 })
  }),

  http.post('/api/news/:id/comments/:commentId/vote', async ({ request, params }) => {
    await delay(100)
    const { vote } = await request.json() as { vote: 'up' | 'down' }
    const findAndVote = (clist: Comment[]): boolean => {
      for (const c of clist) {
        if (c.id === params.commentId) {
          const prevVote = c.userVote
          if (prevVote === vote) {
            c.userVote = null
            if (vote === 'up') c.upvotes = Math.max((c.upvotes || 0) - 1, 0)
            else c.downvotes = Math.max((c.downvotes || 0) - 1, 0)
          } else {
            if (prevVote === 'up') c.upvotes = Math.max((c.upvotes || 0) - 1, 0)
            if (prevVote === 'down') c.downvotes = Math.max((c.downvotes || 0) - 1, 0)
            c.userVote = vote
            if (vote === 'up') c.upvotes = (c.upvotes || 0) + 1
            else c.downvotes = (c.downvotes || 0) + 1
          }
          return true
        }
        if (c.replies?.length && findAndVote(c.replies)) return true
      }
      return false
    }
    findAndVote(comments)
    const c = comments.find(x => x.id === params.commentId) ||
              comments.flatMap(x => x.replies).find(x => x.id === params.commentId)
    if (c) {
      return HttpResponse.json({ ok: true, upvotes: c.upvotes, downvotes: c.downvotes, userVote: c.userVote })
    }
    return HttpResponse.json({ error: 'Not found' }, { status: 404 })
  }),

  http.post('/api/news/:id/feature', async ({ params }) => {
    await delay(100)
    const item = news.find(n => n.id === params.id)
    if (item) item.featured = !item.featured
    return HttpResponse.json({ featured: item?.featured, id: params.id })
  }),

  // ========== Column Comments ==========
  http.get('/api/column/:id/comments', async ({ params }) => {
    await delay(200)
    return HttpResponse.json(comments.filter(c => c.knowledgeId === params.id))
  }),

  http.post('/api/column/:id/comments', async ({ request, params }) => {
    await delay(300)
    const { content, parentId } = await request.json() as { content: string; parentId?: string }
    const newComment: Comment = {
      id: `c${comments.length + 1}`,
      knowledgeId: params.id as string,
      parentId: parentId || null,
      author: mockUsers[0],
      content,
      createdAt: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      userVote: null,
      replies: [],
    }
    comments.push(newComment)
    return HttpResponse.json(newComment, { status: 201 })
  }),

  http.post('/api/column/:id/comments/:commentId/vote', async ({ request, params }) => {
    await delay(100)
    const { vote } = await request.json() as { vote: 'up' | 'down' }
    const findAndVote = (clist: Comment[]): boolean => {
      for (const c of clist) {
        if (c.id === params.commentId) {
          const prevVote = c.userVote
          if (prevVote === vote) {
            c.userVote = null
            if (vote === 'up') c.upvotes = Math.max((c.upvotes || 0) - 1, 0)
            else c.downvotes = Math.max((c.downvotes || 0) - 1, 0)
          } else {
            if (prevVote === 'up') c.upvotes = Math.max((c.upvotes || 0) - 1, 0)
            if (prevVote === 'down') c.downvotes = Math.max((c.downvotes || 0) - 1, 0)
            c.userVote = vote
            if (vote === 'up') c.upvotes = (c.upvotes || 0) + 1
            else c.downvotes = (c.downvotes || 0) + 1
          }
          return true
        }
        if (c.replies?.length && findAndVote(c.replies)) return true
      }
      return false
    }
    findAndVote(comments)
    const c = comments.find(x => x.id === params.commentId) ||
              comments.flatMap(x => x.replies).find(x => x.id === params.commentId)
    if (c) {
      return HttpResponse.json({ ok: true, upvotes: c.upvotes, downvotes: c.downvotes, userVote: c.userVote })
    }
    return HttpResponse.json({ error: 'Not found' }, { status: 404 })
  }),

  // ========== Planner ==========
  ...plannerHandlers,
]
