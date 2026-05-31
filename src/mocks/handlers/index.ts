import { http, HttpResponse, delay } from 'msw'
import {
  mockKnowledge, mockComments, mockUsers, mockCommunityPosts,
  mockMessages, mockFriendRequests, mockNotifications,
  mockBookmarkedIds, mockLikedItems,
  mockTrendingTopics, mockReputationEntries, mockActiveUsers,
  mockNews, mockReports, mockAppeals,
  getConversations,
} from '../data'
import type { KnowledgeItem, CommunityPost, NewsItem, Message, FriendRequest, Comment, SortMode, TimeFilter, CollaborationType } from '@/types'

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
    const { content } = await request.json() as { content: string }
    const newComment: Comment = {
      id: `c${comments.length + 1}`,
      knowledgeId: params.id as string,
      author: mockUsers[0],
      content,
      createdAt: new Date().toISOString(),
      replies: [],
    }
    comments.push(newComment)
    const item = knowledge.find(k => k.id === params.id)
    if (item) item.commentsCount += 1
    return HttpResponse.json(newComment, { status: 201 })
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
    const { content } = await request.json() as { content: string }
    const newComment: Comment = {
      id: `c${comments.length + 1}`,
      knowledgeId: params.id as string,
      author: mockUsers[0],
      content,
      createdAt: new Date().toISOString(),
      replies: [],
    }
    comments.push(newComment)
    const item = news.find(n => n.id === params.id)
    if (item) item.commentsCount += 1
    return HttpResponse.json(newComment, { status: 201 })
  }),

  http.post('/api/news/:id/feature', async ({ params }) => {
    await delay(100)
    const item = news.find(n => n.id === params.id)
    if (item) item.featured = !item.featured
    return HttpResponse.json({ featured: item?.featured, id: params.id })
  }),
]
