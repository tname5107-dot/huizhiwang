import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { RichTextEditor } from '@/components/ui/richtext-editor'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { EDUCATION_LEVELS, SUBJECTS, COMMUNITY_TABS, COLLABORATION_TABS, NEWS_CATEGORIES, type EducationLevel } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { useKnowledgeStore } from '@/store/knowledgeStore'
import { useCommunityStore } from '@/store/communityStore'
import { Handshake, BookOpen, Users, Upload, FileText, Send, ArrowLeft, LogIn, Newspaper, Sparkles } from 'lucide-react'
import { WritingButton } from '@/components/writing/WritingPanel'

type UploadMode = 'knowledge' | 'community' | 'news' | 'collaboration'

async function parseUploadError(res: Response): Promise<string> {
  if (res.status === 413) {
    return '文件过大，最大支持 100MB，请压缩后重试'
  }
  if (res.status === 415) {
    return '不支持的文件类型，请上传 PDF、Word、PPT、图片或文本文件'
  }
  try {
    const body = await res.json()
    if (body.error) return body.error
  } catch {}
  return `上传失败 (HTTP ${res.status})，请重试`
}

export function UploadPage() {
  const { user } = useAuthStore()
  const { addItem } = useKnowledgeStore()
  const { addPost } = useCommunityStore()
  const navigate = useNavigate()
  const location = useLocation()

  const getMode = (): UploadMode => {
    if (location.pathname === '/upload/community') return 'community'
    if (location.pathname === '/upload/news') return 'news'
    if (location.pathname === '/upload/collaboration') return 'collaboration'
    return 'knowledge'
  }

  const mode = getMode()

  // Knowledge fields
  const [type, setType] = useState<'article' | 'file'>('article')
  const [level, setLevel] = useState<EducationLevel>('junior')
  const [subject, setSubject] = useState('')

  // Community/Collaboration fields
  const [postType, setPostType] = useState<string>(() => {
    if (location.pathname === '/upload/collaboration') return 'find_teacher'
    if (location.pathname === '/upload/community') return 'knowledge'
    return 'knowledge'
  })

  // News fields
  const [newsCategory, setNewsCategory] = useState<string>('academic')
  const [source, setSource] = useState('')

  // Common fields
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [content, setContent] = useState('')
  const [tags, setTags] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [fileMeta, setFileMeta] = useState<{
    fileUrl: string; fileName: string; fileType: string; fileSize: number; extractedText: string
  } | null>(null)
  const [editedExtractedText, setEditedExtractedText] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [uploadError, setUploadError] = useState('')
  const [suggestion, setSuggestion] = useState<{ educationLevel: string; subject: string; confidence: number; reason: string } | null>(null)
  const userChangedLevel = useRef(false)
  const userChangedSubject = useRef(false)

  // AI writing helpers
  const getPlainText = () => {
    const temp = document.createElement('div')
    temp.innerHTML = content
    return temp.textContent || temp.innerText || ''
  }
  const applyAiResult = (text: string) => {
    const html = text
      .split('\n\n')
      .map((p: string) => p.trim())
      .filter(Boolean)
      .map((p: string) => {
        if (p.startsWith('# ')) return `<h2>${p.slice(2)}</h2>`
        if (p.startsWith('## ')) return `<h3>${p.slice(3)}</h3>`
        if (p.startsWith('- ')) return `<ul><li>${p.slice(2)}</li></ul>`
        return `<p>${p}</p>`
      })
      .join('')
    setContent(html)
  }

  // Auto-categorization: debounce title input
  useEffect(() => {
    if (mode !== 'knowledge' || !title.trim() || title.trim().length < 2) {
      setSuggestion(null)
      return
    }
    const timer = setTimeout(() => {
      fetch('/api/knowledge/categorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description: summary }),
      }).then(r => r.json()).then(data => {
        if (data.confidence >= 0.3) {
          setSuggestion(data)
          if (data.confidence >= 0.5) {
            if (!userChangedLevel.current) setLevel(data.educationLevel as EducationLevel)
            if (!userChangedSubject.current && data.subject) setSubject(data.subject)
          }
        } else {
          setSuggestion(null)
        }
      }).catch(() => {})
    }, 500)
    return () => clearTimeout(timer)
  }, [title, summary, mode])

  // Reset user change flags on mode change
  useEffect(() => {
    userChangedLevel.current = false
    userChangedSubject.current = false
  }, [mode])

  if (!user) {
    return (
      <div className="max-w-md mx-auto py-20 text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-secondary/50 mb-4">
          <LogIn className="w-7 h-7 text-muted-foreground/65" />
        </div>
        <h2 className="text-xl font-semibold mb-2 font-heading">请先登录</h2>
        <p className="text-sm text-muted-foreground mb-6">发布内容需要先登录账号</p>
        <Button onClick={() => navigate('/login')} className="gap-2"><LogIn className="w-4 h-4" />去登录</Button>
      </div>
    )
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (!selectedFile) return
    setFile(selectedFile)
    setUploading(true)
    setFileMeta(null)

    const formData = new FormData()
    formData.append('file', selectedFile)
    setUploadError('')
    try {
      const res = await fetch('/api/files/upload', {
        method: 'POST',
        body: formData,
      })
      if (res.ok) {
        const meta = await res.json()
        setFileMeta(meta)
        setEditedExtractedText(meta.extractedText || '')
        setUploadError('')
      } else {
        const msg = await parseUploadError(res)
        setUploadError(msg)
      }
    } catch { setUploadError('网络错误，请检查网络后重试') }
    setUploading(false)
  }

  const validate = (): boolean => {
    const errs: Record<string, string> = {}
    if (!title.trim()) errs.title = '标题不能为空'
    else if (title.trim().length > 200) errs.title = '标题不能超过200字'
    if (mode === 'knowledge' && !summary.trim()) errs.summary = '摘要不能为空'
    if (mode === 'news' && !summary.trim()) errs.summary = '摘要不能为空'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async () => {
    if (!validate()) return
    setSubmitting(true)

    if (mode === 'collaboration') {
      const res = await fetch('/api/collaboration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: postType,
          title,
          content,
          tags: tags.split(',').map(t => t.trim()).filter(Boolean),
          fileName: fileMeta?.fileName || file?.name || '',
          fileUrl: fileMeta?.fileUrl || '',
          fileType: fileMeta?.fileType || '',
          fileSize: fileMeta?.fileSize || 0,
          extractedText: editedExtractedText,
        }),
      })
      const item = await res.json()
      if (!res.ok) { setErrors(prev => ({ ...prev, submit: item.error || '发布失败，请稍后重试' })); setSubmitting(false); return }
      setSubmitting(false)
      navigate(`/collaboration/${item.id}`)
    } else if (mode === 'news') {
      const res = await fetch('/api/news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          summary,
          content,
          category: newsCategory,
          source: source || '用户投稿',
          tags: tags.split(',').map(t => t.trim()).filter(Boolean),
          fileName: fileMeta?.fileName || file?.name || '',
          fileUrl: fileMeta?.fileUrl || '',
          fileType: fileMeta?.fileType || '',
          fileSize: fileMeta?.fileSize || 0,
          extractedText: editedExtractedText,
        }),
      })
      const item = await res.json()
      if (!res.ok) { setErrors(prev => ({ ...prev, submit: item.error || '发布失败，请稍后重试' })); setSubmitting(false); return }
      setSubmitting(false)
      navigate(`/news/${item.id}`)
    } else if (mode === 'community') {
      const res = await fetch('/api/community', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: postType,
          title,
          content,
          tags: tags.split(',').map(t => t.trim()).filter(Boolean),
          fileName: fileMeta?.fileName || file?.name || '',
          fileUrl: fileMeta?.fileUrl || '',
          fileType: fileMeta?.fileType || '',
          fileSize: fileMeta?.fileSize || 0,
          extractedText: editedExtractedText,
        }),
      })
      const item = await res.json()
      if (!res.ok) { setErrors(prev => ({ ...prev, submit: item.error || '发布失败，请稍后重试' })); setSubmitting(false); return }
      addPost(item)
      setSubmitting(false)
      navigate(`/community/${item.id}`)
    } else {
      const res = await fetch('/api/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          summary,
          content,
          educationLevel: level,
          subject: subject || (SUBJECTS[level]?.[0] ?? ''),
          tags: tags.split(',').map(t => t.trim()).filter(Boolean),
          type,
          fileName: fileMeta?.fileName || file?.name || '',
          fileUrl: fileMeta?.fileUrl || '',
          fileType: fileMeta?.fileType || '',
          fileSize: fileMeta?.fileSize || 0,
          extractedText: editedExtractedText,
        }),
      })
      const item = await res.json()
      if (!res.ok) { setErrors(prev => ({ ...prev, submit: item.error || '发布失败，请稍后重试' })); setSubmitting(false); return }
      addItem(item)
      setSubmitting(false)
      navigate(`/zhizhiwu/${item.id}`)
    }
  }

  const modeTitle = mode === 'knowledge' ? '发布知识到知无涯' : mode === 'news' ? '发布资讯' : mode === 'collaboration' ? '发布协作需求' : '发布帖子'
  const modeDesc = mode === 'knowledge' ? '向知无涯知识库添加新的学习资料'
    : mode === 'news' ? '分享学术文献、会议通知、行业动态等资讯'
    : mode === 'collaboration' ? '找老师、找学生、找同学、找伙伴，发布协作需求'
    : '在社区中分享经验、知识或发起提问'

  return (
    <div className="max-w-2xl mx-auto">
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4 group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
        返回
      </button>

      <h1 className="text-2xl font-semibold mb-2 font-heading flex items-center gap-2">
        {mode === 'collaboration' && <Handshake className="w-5 h-5 text-primary" />}
        {mode === 'knowledge' && <BookOpen className="w-5 h-5 text-primary" />}
        {mode === 'community' && <Users className="w-5 h-5 text-primary" />}
        {mode === 'news' && <Newspaper className="w-5 h-5 text-primary" />}
        {modeTitle}
      </h1>
      <p className="text-sm text-muted-foreground mb-6">{modeDesc}</p>

      <div className="flex gap-2 mb-6">
        <Button
          variant={mode === 'knowledge' ? 'default' : 'outline'}
          size="sm"
          onClick={() => navigate('/upload')}
          className="gap-1.5"
        >
          <BookOpen className="w-3.5 h-3.5" />
          知无涯
        </Button>
        <Button
          variant={mode === 'community' ? 'default' : 'outline'}
          size="sm"
          onClick={() => navigate('/upload/community')}
          className="gap-1.5"
        >
          <Users className="w-3.5 h-3.5" />
          社区/协作
        </Button>
        <Button
          variant={mode === 'news' ? 'default' : 'outline'}
          size="sm"
          onClick={() => navigate('/upload/news')}
          className="gap-1.5"
        >
          <Newspaper className="w-3.5 h-3.5" />
          资讯
        </Button>
        <Button
          variant={mode === 'collaboration' ? 'default' : 'outline'}
          size="sm"
          onClick={() => navigate('/upload/collaboration')}
          className="gap-1.5"
        >
          <Handshake className="w-3.5 h-3.5" />
          协作
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-5 pt-6">
          {mode === 'news' ? (
            /* News upload */
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium">资讯分类</Label>
                  <Select value={newsCategory} onValueChange={(v: string | null) => setNewsCategory(v ?? 'academic')}>
                    <SelectTrigger className="bg-secondary/20 border-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {NEWS_CATEGORIES.map(c => (
                        <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium">来源</Label>
                  <Input placeholder="如：教育部、Nature..." value={source} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSource(e.target.value)} className="bg-secondary/20 border-0" />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">标题 <span className="text-destructive">*</span></Label>
                <Input placeholder="给你的资讯起个标题..." value={title} onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setTitle(e.target.value); setErrors(prev => ({ ...prev, title: '' })) }} className="bg-secondary/20 border-0" />
                {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">摘要 <span className="text-destructive">*</span></Label>
                <Textarea placeholder="简单描述资讯的核心内容..." value={summary} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => { setSummary(e.target.value); setErrors(prev => ({ ...prev, summary: '' })) }} rows={2} className="bg-secondary/20 border-0 resize-none" />
                {errors.summary && <p className="text-xs text-destructive">{errors.summary}</p>}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">正文内容</Label>
                  <WritingButton onGetEditorText={getPlainText} onApply={applyAiResult} />
                </div>
                <RichTextEditor value={content} onChange={setContent} placeholder="撰写详细内容..." />
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">上传文件（可选）</Label>
                <Input type="file" accept=".pdf,.docx,.pptx,.txt,.md,.csv,.png,.jpg,.jpeg,.gif,.webp" onChange={handleFileChange} className="bg-secondary/20 border-0 file:bg-primary file:text-primary-foreground file:border-0 file:rounded-md file:text-xs file:px-3 file:py-1 file:mr-3 file:cursor-pointer" />
                {uploading && <p className="text-sm text-muted-foreground">上传中，正在解析文件...</p>}
                {uploadError && <p className="text-sm text-destructive">{uploadError}</p>}
                {fileMeta && (
                  <div className="flex items-center gap-2 text-sm">
                    <Badge variant="secondary" className="text-xs font-normal bg-[#00FF88]/[0.08] text-[#00FF88] border-[#00FF88]/25">上传成功</Badge>
                    <span className="text-muted-foreground">{fileMeta.fileName}</span>
                    {fileMeta.extractedText && <span className="text-muted-foreground/85 text-xs">({editedExtractedText.length} 字符已提取)</span>}
                  </div>
                )}
                {fileMeta?.extractedText && (
                  <div className="space-y-1.5 mt-2">
                    <Label className="text-sm font-medium flex items-center gap-2">
                      提取的文本内容 <Badge variant="secondary" className="text-xs font-normal">可编辑</Badge>
                    </Label>
                    <Textarea
                      value={editedExtractedText}
                      onChange={(e) => setEditedExtractedText(e.target.value)}
                      rows={8}
                      className="bg-secondary/20 border-0 text-sm font-mono"
                      placeholder="提取的文本内容..."
                    />
                    <p className="text-xs text-muted-foreground">如提取内容有乱码，请在此修正后再发布</p>
                  </div>
                )}
                {!uploading && file && !fileMeta && <p className="text-sm text-muted-foreground">已选择: {file.name}</p>}
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">标签</Label>
                <Input placeholder="逗号分隔，如: 高考, 政策, 2026" value={tags} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTags(e.target.value)} className="bg-secondary/20 border-0" />
              </div>
            </>
          ) : mode === 'community' ? (
            /* Community upload */
            <>
              <div className="space-y-2">
                <Label className="text-sm font-medium">帖子类型</Label>
                <Tabs value={postType} onValueChange={setPostType}>
                  <TabsList className="bg-secondary/50 flex-wrap h-auto gap-1 p-1">
                    {COMMUNITY_TABS.map(t => (
                      <TabsTrigger key={t.value} value={t.value} className="text-sm">{t.label}</TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">标题 <span className="text-destructive">*</span></Label>
                <Input placeholder="给你的帖子起个标题..." value={title} onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setTitle(e.target.value); setErrors(prev => ({ ...prev, title: '' })) }} className="bg-secondary/20 border-0" />
                {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">内容</Label>
                  <WritingButton onGetEditorText={getPlainText} onApply={applyAiResult} />
                </div>
                <RichTextEditor value={content} onChange={setContent} placeholder="详细描述..." />
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">上传文件（可选）</Label>
                <Input type="file" accept=".pdf,.docx,.pptx,.txt,.md,.csv,.png,.jpg,.jpeg,.gif,.webp" onChange={handleFileChange} className="bg-secondary/20 border-0 file:bg-primary file:text-primary-foreground file:border-0 file:rounded-md file:text-xs file:px-3 file:py-1 file:mr-3 file:cursor-pointer" />
                {uploading && <p className="text-sm text-muted-foreground">上传中，正在解析文件...</p>}
                {uploadError && <p className="text-sm text-destructive">{uploadError}</p>}
                {fileMeta && (
                  <div className="flex items-center gap-2 text-sm">
                    <Badge variant="secondary" className="text-xs font-normal bg-[#00FF88]/[0.08] text-[#00FF88] border-[#00FF88]/25">上传成功</Badge>
                    <span className="text-muted-foreground">{fileMeta.fileName}</span>
                    {fileMeta.extractedText && <span className="text-muted-foreground/85 text-xs">({editedExtractedText.length} 字符已提取)</span>}
                  </div>
                )}
                {fileMeta?.extractedText && (
                  <div className="space-y-1.5 mt-2">
                    <Label className="text-sm font-medium flex items-center gap-2">
                      提取的文本内容 <Badge variant="secondary" className="text-xs font-normal">可编辑</Badge>
                    </Label>
                    <Textarea
                      value={editedExtractedText}
                      onChange={(e) => setEditedExtractedText(e.target.value)}
                      rows={8}
                      className="bg-secondary/20 border-0 text-sm font-mono"
                      placeholder="提取的文本内容..."
                    />
                    <p className="text-xs text-muted-foreground">如提取内容有乱码，请在此修正后再发布</p>
                  </div>
                )}
                {!uploading && file && !fileMeta && <p className="text-sm text-muted-foreground">已选择: {file.name}</p>}
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">标签</Label>
                <Input placeholder="逗号分隔，如: 数学, 学习方法" value={tags} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTags(e.target.value)} className="bg-secondary/20 border-0" />
              </div>
            </>
          ) : mode === 'collaboration' ? (
            /* Collaboration upload */
            <>
              <div className="space-y-2">
                <Label className="text-sm font-medium">协作类型</Label>
                <Tabs value={postType} onValueChange={setPostType}>
                  <TabsList className="bg-secondary/50 flex-wrap h-auto gap-1 p-1">
                    {COLLABORATION_TABS.map(t => (
                      <TabsTrigger key={t.value} value={t.value} className="text-sm">{t.label}</TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">标题 <span className="text-destructive">*</span></Label>
                <Input placeholder="给你的协作需求起个标题..." value={title} onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setTitle(e.target.value); setErrors(prev => ({ ...prev, title: '' })) }} className="bg-secondary/20 border-0" />
                {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">详细描述</Label>
                  <WritingButton onGetEditorText={getPlainText} onApply={applyAiResult} />
                </div>
                <RichTextEditor value={content} onChange={setContent} placeholder="描述你的需求，包括要求、时间安排、期望等..." />
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">上传文件（可选）</Label>
                <Input type="file" accept=".pdf,.docx,.pptx,.txt,.md,.csv,.png,.jpg,.jpeg,.gif,.webp" onChange={handleFileChange} className="bg-secondary/20 border-0 file:bg-primary file:text-primary-foreground file:border-0 file:rounded-md file:text-xs file:px-3 file:py-1 file:mr-3 file:cursor-pointer" />
                {uploading && <p className="text-sm text-muted-foreground">上传中，正在解析文件...</p>}
                {uploadError && <p className="text-sm text-destructive">{uploadError}</p>}
                {fileMeta && (
                  <div className="flex items-center gap-2 text-sm">
                    <Badge variant="secondary" className="text-xs font-normal bg-[#00FF88]/[0.08] text-[#00FF88] border-[#00FF88]/25">上传成功</Badge>
                    <span className="text-muted-foreground">{fileMeta.fileName}</span>
                    {fileMeta.extractedText && <span className="text-muted-foreground/85 text-xs">({editedExtractedText.length} 字符已提取)</span>}
                  </div>
                )}
                {fileMeta?.extractedText && (
                  <div className="space-y-1.5 mt-2">
                    <Label className="text-sm font-medium flex items-center gap-2">
                      提取的文本内容 <Badge variant="secondary" className="text-xs font-normal">可编辑</Badge>
                    </Label>
                    <Textarea
                      value={editedExtractedText}
                      onChange={(e) => setEditedExtractedText(e.target.value)}
                      rows={8}
                      className="bg-secondary/20 border-0 text-sm font-mono"
                      placeholder="提取的文本内容..."
                    />
                    <p className="text-xs text-muted-foreground">如提取内容有乱码，请在此修正后再发布</p>
                  </div>
                )}
                {!uploading && file && !fileMeta && <p className="text-sm text-muted-foreground">已选择: {file.name}</p>}
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">标签</Label>
                <Input placeholder="逗号分隔，如: 数学, 高中, 线上" value={tags} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTags(e.target.value)} className="bg-secondary/20 border-0" />
              </div>
            </>
          ) : (
            /* Knowledge upload */
            <>
              <Tabs value={type} onValueChange={(v: string) => setType(v as 'article' | 'file')}>
                <TabsList className="bg-secondary/50">
                  <TabsTrigger value="article" className="gap-1.5"><FileText className="w-3.5 h-3.5" />图文文章</TabsTrigger>
                  <TabsTrigger value="file" className="gap-1.5"><Upload className="w-3.5 h-3.5" />文件上传</TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium">学段</Label>
                  <Select value={level} onValueChange={(v: string | null) => { setLevel((v || 'junior') as EducationLevel); setSubject(''); userChangedLevel.current = true; userChangedSubject.current = true }}>
                    <SelectTrigger className="bg-secondary/20 border-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EDUCATION_LEVELS.map(l => (
                        <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-medium">学科/专业</Label>
                  <Select value={subject} onValueChange={(v: string | null) => { setSubject(v ?? ''); userChangedSubject.current = true }}>
                    <SelectTrigger className="bg-secondary/20 border-0">
                      <SelectValue placeholder="选择学科" />
                    </SelectTrigger>
                    <SelectContent>
                      {(SUBJECTS[level] || []).map(s => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">标题 <span className="text-destructive">*</span></Label>
                <Input placeholder="给你的知识起个好标题..." value={title} onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setTitle(e.target.value); setErrors(prev => ({ ...prev, title: '' })) }} className="bg-secondary/20 border-0" />
                {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
                {suggestion && suggestion.confidence >= 0.3 && (
                  <div className="flex items-center gap-2 mt-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span className="text-xs text-muted-foreground">智能识别：</span>
                    <Badge variant="secondary" className="text-xs font-normal bg-[#F59E0B]/10 text-[#B45309] border-[#F59E0B]/25">
                      {EDUCATION_LEVELS.find(l => l.value === suggestion.educationLevel)?.label || suggestion.educationLevel}
                    </Badge>
                    {suggestion.subject && (
                      <Badge variant="secondary" className="text-xs font-normal bg-primary/10 text-primary">
                        {suggestion.subject}
                      </Badge>
                    )}
                    <span className="text-xs text-muted-foreground/85">({Math.round(suggestion.confidence * 100)}% 匹配)</span>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">摘要 <span className="text-destructive">*</span></Label>
                <Textarea placeholder="简单描述知识的核心内容..." value={summary} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => { setSummary(e.target.value); setErrors(prev => ({ ...prev, summary: '' })) }} rows={2} className="bg-secondary/20 border-0 resize-none" />
                {errors.summary && <p className="text-xs text-destructive">{errors.summary}</p>}
              </div>

              {type === 'article' ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-medium">正文内容</Label>
                    <WritingButton onGetEditorText={getPlainText} onApply={applyAiResult} />
                  </div>
                  <RichTextEditor value={content} onChange={setContent} placeholder="撰写详细内容..." />
                </div>
              ) : (
                <div className="space-y-2">
                  <Label className="text-sm font-medium">上传文件</Label>
                  <Input type="file" accept=".pdf,.docx,.pptx,.txt,.md,.csv,.png,.jpg,.jpeg,.gif,.webp" onChange={handleFileChange} className="bg-secondary/20 border-0 file:bg-primary file:text-primary-foreground file:border-0 file:rounded-md file:text-xs file:px-3 file:py-1 file:mr-3 file:cursor-pointer" />
                  {uploading && <p className="text-sm text-muted-foreground">上传中，正在解析文件...</p>}
                  {uploadError && <p className="text-sm text-destructive">{uploadError}</p>}
                  {fileMeta && (
                    <div className="flex items-center gap-2 text-sm">
                      <Badge variant="secondary" className="text-xs font-normal bg-[#00FF88]/[0.08] text-[#00FF88] border-[#00FF88]/25">
                        上传成功
                      </Badge>
                      <span className="text-muted-foreground">{fileMeta.fileName}</span>
                      {fileMeta.extractedText && <span className="text-muted-foreground/85 text-xs">({editedExtractedText.length} 字符已提取)</span>}
                    </div>
                  )}
                  {fileMeta?.extractedText && (
                    <div className="space-y-1.5 mt-2">
                      <Label className="text-sm font-medium flex items-center gap-2">
                        提取的文本内容 <Badge variant="secondary" className="text-xs font-normal">可编辑</Badge>
                      </Label>
                      <Textarea
                        value={editedExtractedText}
                        onChange={(e) => setEditedExtractedText(e.target.value)}
                        rows={8}
                        className="bg-secondary/20 border-0 text-sm font-mono"
                        placeholder="提取的文本内容..."
                      />
                      <p className="text-xs text-muted-foreground">如提取内容有乱码，请在此修正后再发布</p>
                    </div>
                  )}
                  {!uploading && file && !fileMeta && <p className="text-sm text-muted-foreground">已选择: {file.name}</p>}
                </div>
              )}

              <div className="space-y-2">
                <Label className="text-sm font-medium">标签</Label>
                <Input placeholder="逗号分隔，如: 数学, 初中, 方程" value={tags} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTags(e.target.value)} className="bg-secondary/20 border-0" />
              </div>
            </>
          )}


          {errors.submit && <p className="text-sm text-destructive">{errors.submit}</p>}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => navigate(-1)}>取消</Button>
            <Button onClick={handleSubmit} disabled={!title.trim() || submitting || uploading || (type === 'file' && !fileMeta)} className="gap-2">
              {submitting ? '发布中...' : <><Send className="w-4 h-4" />发布</>}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
