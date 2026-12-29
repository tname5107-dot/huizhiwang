import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import type { Figure } from '@/types'
import { Plus, Edit2, Trash2, Globe, BookOpen, RefreshCw, Loader2, FileText } from 'lucide-react'

const STATUS_LABELS: Record<string, string> = { draft: '草稿', published: '已发布', hidden: '已隐藏' }
const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-600 border-gray-200',
  published: 'bg-green-50 text-green-700 border-green-200',
  hidden: 'bg-yellow-50 text-yellow-700 border-yellow-200',
}

export function FiguresManagePage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold font-mono text-[#E2E8F0]">
          名人管理
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          管理历史名人资料、系统提示词和知识库
        </p>
      </div>

      <Tabs defaultValue="figures">
        <TabsList className="mb-4">
          <TabsTrigger value="figures">名人管理</TabsTrigger>
          <TabsTrigger value="sources">资料来源</TabsTrigger>
        </TabsList>
        <TabsContent value="figures">
          <FiguresList />
        </TabsContent>
        <TabsContent value="sources">
          <SourcesView />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function FiguresList() {
  const [figures, setFigures] = useState<Figure[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingFigure, setEditingFigure] = useState<Figure | null>(null)

  const loadFigures = useCallback(() => {
    fetch('/api/admin/figures')
      .then(r => r.json())
      .then(setFigures)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { loadFigures() }, [loadFigures])

  const handleCreate = async (data: Record<string, unknown>) => {
    const res = await fetch('/api/admin/figures', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (res.ok) { loadFigures(); setDialogOpen(false) }
  }

  const handleEdit = async (id: string, data: Record<string, unknown>) => {
    const res = await fetch(`/api/admin/figures/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (res.ok) { loadFigures(); setDialogOpen(false); setEditingFigure(null) }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('确定删除此名人？这将同时删除所有关联的资料和知识片段。')) return
    await fetch(`/api/admin/figures/${id}`, { method: 'DELETE' })
    loadFigures()
  }

  const handleCrawl = async (id: string) => {
    const res = await fetch(`/api/admin/figures/${id}/crawl`, { method: 'POST' })
    const data = await res.json()
    alert(data.message || '抓取已启动')
  }

  const handleReindex = async (id: string) => {
    const res = await fetch(`/api/admin/figures/${id}/reindex`, { method: 'POST' })
    const data = await res.json()
    alert(data.message || '重索引已启动')
  }

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="w-6 h-6 animate-spin text-[#00E5FF]" />
      </div>
    )
  }

  return (
    <div>
      <div className="flex justify-end mb-4">
        <Button
          variant="vermilion"
          size="sm"
          onClick={() => { setEditingFigure(null); setDialogOpen(true) }}
          className="gap-1.5"
        >
          <Plus className="w-4 h-4" />
          创建名人
        </Button>
      </div>

      {figures.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-[#64748B]">暂无名人，点击"创建名人"开始</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {figures.map(figure => (
            <Card key={figure.id}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="shrink-0 w-10 h-10 rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center font-bold text-primary text-sm font-mono">
                      {figure.name[0]}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#E2E8F0] truncate font-mono">
                        {figure.name}
                        {figure.nameEn && <span className="text-[#64748B]/50 text-xs ml-1">{figure.nameEn}</span>}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className={cn('text-[0.6rem] px-1.5 py-0', STATUS_COLORS[figure.status])}>
                          {STATUS_LABELS[figure.status]}
                        </Badge>
                        {figure.fields?.slice(0, 3).map(f => (
                          <span key={f} className="text-xs text-[#64748B]">{f}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button variant="ghost" size="sm" onClick={() => handleCrawl(figure.id)} title="抓取Wikipedia">
                      <Globe className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleReindex(figure.id)} title="重索引">
                      <RefreshCw className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => { setEditingFigure(figure); setDialogOpen(true) }}
                      title="编辑"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(figure.id)} title="删除">
                      <Trash2 className="w-3.5 h-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {dialogOpen && (
        <FigureEditDialog
          figure={editingFigure}
          onSave={(data) => editingFigure ? handleEdit(editingFigure.id, data) : handleCreate(data)}
          onClose={() => { setDialogOpen(false); setEditingFigure(null) }}
        />
      )}
    </div>
  )
}

function FigureEditDialog({
  figure,
  onSave,
  onClose,
}: {
  figure: Figure | null
  onSave: (data: Record<string, unknown>) => void
  onClose: () => void
}) {
  const [name, setName] = useState(figure?.name || '')
  const [nameEn, setNameEn] = useState(figure?.nameEn || '')
  const [era, setEra] = useState(figure?.era || '')
  const [fieldsStr, setFieldsStr] = useState(figure?.fields?.join(', ') || '')
  const [bio, setBio] = useState(figure?.bio || '')
  const [quotesStr, setQuotesStr] = useState(figure?.quotes?.join('\n') || '')
  const [systemPrompt, setSystemPrompt] = useState(figure?.systemPrompt || '')
  const [status, setStatus] = useState(figure?.status || 'draft')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async () => {
    if (!name.trim()) return
    setSaving(true)
    await onSave({
      name: name.trim(),
      name_en: nameEn.trim() || undefined,
      era: era.trim() || undefined,
      fields: fieldsStr.split(',').map(s => s.trim()).filter(Boolean),
      bio: bio.trim() || undefined,
      quotes: quotesStr.split('\n').map(s => s.trim()).filter(Boolean),
      system_prompt: systemPrompt.trim() || undefined,
      status,
    })
    setSaving(false)
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-[family-name:var(--font-heading)]">
            {figure ? `编辑 ${figure.name}` : '创建名人'}
          </DialogTitle>
          <DialogDescription>
            输入名字后系统会自动从 Wikipedia 填充基础信息
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium">名字 *</label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="如：高斯" className="mt-1" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium">英文名</label>
              <Input value={nameEn} onChange={e => setNameEn(e.target.value)} placeholder="Carl Friedrich Gauss" className="mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">时代</label>
              <Input value={era} onChange={e => setEra(e.target.value)} placeholder="1777-1855" className="mt-1" />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium">领域（逗号分隔）</label>
            <Input value={fieldsStr} onChange={e => setFieldsStr(e.target.value)} placeholder="数学, 物理学, 天文学" className="mt-1" />
          </div>
          <div>
            <label className="text-sm font-medium">生平简介</label>
            <Textarea value={bio} onChange={e => setBio(e.target.value)} placeholder="自动从Wikipedia填充..." rows={4} className="mt-1" />
          </div>
          <div>
            <label className="text-sm font-medium">名言（一行一句）</label>
            <Textarea value={quotesStr} onChange={e => setQuotesStr(e.target.value)} placeholder="数学是科学的皇后" rows={3} className="mt-1" />
          </div>
          <div>
            <label className="text-sm font-medium">System Prompt（决定AI角色）</label>
            <Textarea value={systemPrompt} onChange={e => setSystemPrompt(e.target.value)} placeholder="你是高斯..." rows={6} className="mt-1 font-mono text-xs" />
          </div>
          <div>
            <label className="text-sm font-medium">状态</label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">草稿</SelectItem>
                <SelectItem value="published">已发布</SelectItem>
                <SelectItem value="hidden">已隐藏</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>取消</Button>
          <Button variant="vermilion" onClick={handleSubmit} disabled={!name.trim() || saving}>
            {saving ? '保存中...' : figure ? '保存' : '创建'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function SourcesView() {
  const [figures, setFigures] = useState<Figure[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [sources, setSources] = useState<any[]>([])
  const [newText, setNewText] = useState('')
  const [sourceType, setSourceType] = useState('manual')
  const [title, setTitle] = useState('')
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    fetch('/api/admin/figures')
      .then(r => r.json())
      .then(setFigures)
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!selectedId) { setSources([]); return }
    fetch(`/api/admin/figures/${selectedId}`)
      .then(r => r.json())
      .then(d => setSources(d.sources || []))
      .catch(() => {})
  }, [selectedId])

  const handleAddSource = async () => {
    if (!newText.trim() || !selectedId) return
    setAdding(true)
    const res = await fetch(`/api/admin/figures/${selectedId}/sources`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source_type: sourceType, title: title || undefined, raw_text: newText }),
    })
    if (res.ok) {
      setNewText(''); setTitle('')
      // Refresh sources
      fetch(`/api/admin/figures/${selectedId}`)
        .then(r => r.json())
        .then(d => setSources(d.sources || []))
        .catch(() => {})
    }
    setAdding(false)
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="text-sm font-medium">选择名人</label>
        <Select value={selectedId} onValueChange={setSelectedId}>
          <SelectTrigger className="mt-1">
            <SelectValue placeholder="选择名人..." />
          </SelectTrigger>
          <SelectContent>
            {figures.map(f => (
              <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {selectedId && (
        <>
          {/* Existing sources */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">已有资料（{sources.length}）</CardTitle>
            </CardHeader>
            <CardContent>
              {sources.length === 0 ? (
                <p className="text-sm text-[#64748B]">暂无资料，请在下方添加</p>
              ) : (
                <div className="space-y-2">
                  {sources.map((s: any) => (
                    <div key={s.id} className="flex items-center justify-between text-sm py-1 border-b border-border/30 last:border-0">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[0.6rem]">{s.sourceType}</Badge>
                        <span className="text-[#E2E8F0]">{s.title || '未命名'}</span>
                      </div>
                      <span className="text-xs text-[#64748B]">
                        {s.chunkCount > 0 ? `${s.chunkCount} chunks` : '未索引'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Add new source */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <FileText className="w-4 h-4" />
                添加资料
              </CardTitle>
              <CardDescription>粘贴文本或上传内容，系统将自动切分并向量索引</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium">类型</label>
                  <Select value={sourceType} onValueChange={setSourceType}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="manual">手动输入</SelectItem>
                      <SelectItem value="book">书籍</SelectItem>
                      <SelectItem value="article">文章</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium">标题</label>
                  <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="资料来源标题" />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium">文本内容</label>
                <Textarea
                  value={newText}
                  onChange={e => setNewText(e.target.value)}
                  placeholder="在此粘贴资料来源的文本内容..."
                  rows={8}
                  className="mt-1"
                />
              </div>
              <Button variant="vermilion" size="sm" onClick={handleAddSource} disabled={!newText.trim() || adding} className="gap-1.5">
                {adding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                添加并索引
              </Button>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
