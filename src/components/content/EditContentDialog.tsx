import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { RichTextEditor } from '@/components/ui/richtext-editor'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { EDUCATION_LEVELS, SUBJECTS, NEWS_CATEGORIES, COMMUNITY_TABS, COLLABORATION_TABS } from '@/types'
import { Edit3, Loader2, Plus, X } from 'lucide-react'

interface EditContentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  contentId: string
  contentType: string
  initialData: {
    title: string
    body?: string
    summary?: string
    tags?: string[]
    extra?: Record<string, string>
  }
  onSaved: (updated: Record<string, unknown>) => void
}

export function EditContentDialog({ open, onOpenChange, contentId, contentType, initialData, onSaved }: EditContentDialogProps) {
  const [title, setTitle] = useState(initialData.title || '')
  const [body, setBody] = useState(initialData.body || '')
  const [summary, setSummary] = useState(initialData.summary || '')
  const [tagInput, setTagInput] = useState('')
  const [tags, setTags] = useState<string[]>(initialData.tags || [])
  const [extra, setExtra] = useState<Record<string, string>>(initialData.extra || {})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const handleAddTag = () => {
    const t = tagInput.trim()
    if (t && !tags.includes(t)) setTags(prev => [...prev, t])
    setTagInput('')
  }

  const handleRemoveTag = (t: string) => setTags(prev => prev.filter(x => x !== t))

  const handleSave = async () => {
    if (!title.trim()) { setError('标题不能为空'); return }
    setSaving(true)
    setError('')

    const payload: Record<string, unknown> = {}
    if (title !== initialData.title) payload.title = title
    if (body !== (initialData.body || '')) payload.body = body
    if (summary !== (initialData.summary || '')) payload.summary = summary
    if (JSON.stringify(tags) !== JSON.stringify(initialData.tags || [])) payload.tags = tags
    if (JSON.stringify(extra) !== JSON.stringify(initialData.extra || {})) payload.extra = extra

    try {
      const res = await fetch(`/api/contents/${contentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (res.ok) {
        const updated = await res.json()
        onSaved(updated)
        onOpenChange(false)
      } else {
        const data = await res.json()
        setError(data.error || '保存失败')
      }
    } catch {
      setError('网络错误，请稍后重试')
    }
    setSaving(false)
  }

  // Reset state when dialog opens with new data
  const handleOpenChange = (open: boolean) => {
    if (open) {
      setTitle(initialData.title || '')
      setBody(initialData.body || '')
      setSummary(initialData.summary || '')
      setTags(initialData.tags || [])
      setExtra(initialData.extra || {})
      setError('')
    }
    onOpenChange(open)
  }

  const renderExtraFields = () => {
    switch (contentType) {
      case 'knowledge':
        return (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">学段</Label>
              <Select value={extra.educationLevel || ''} onValueChange={v => setExtra(prev => ({ ...prev, educationLevel: v }))}>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="选择学段" /></SelectTrigger>
                <SelectContent>
                  {EDUCATION_LEVELS.map(l => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">学科</Label>
              <Select value={extra.subject || ''} onValueChange={v => setExtra(prev => ({ ...prev, subject: v }))}
                disabled={!extra.educationLevel}>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="选择学科" /></SelectTrigger>
                <SelectContent>
                  {(SUBJECTS[extra.educationLevel as keyof typeof SUBJECTS] || []).map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        )
      case 'news':
        return (
          <div className="space-y-1.5">
            <Label className="text-xs">分类</Label>
            <Select value={extra.category || ''} onValueChange={v => setExtra(prev => ({ ...prev, category: v }))}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="选择分类" /></SelectTrigger>
              <SelectContent>
                {NEWS_CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )
      case 'community': {
        const tabs = [...COMMUNITY_TABS]
        return (
          <div className="space-y-1.5">
            <Label className="text-xs">帖子类型</Label>
            <Select value={extra.type || ''} onValueChange={v => setExtra(prev => ({ ...prev, type: v }))}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="选择类型" /></SelectTrigger>
              <SelectContent>
                {tabs.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )
      }
      case 'collaboration': {
        const tabs = [...COLLABORATION_TABS]
        return (
          <div className="space-y-1.5">
            <Label className="text-xs">协作类型</Label>
            <Select value={extra.type || ''} onValueChange={v => setExtra(prev => ({ ...prev, type: v }))}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="选择类型" /></SelectTrigger>
              <SelectContent>
                {tabs.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )
      }
      default:
        return null
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-[family-name:var(--font-heading)]">
            <Edit3 className="w-4 h-4" />
            编辑内容
          </DialogTitle>
          <DialogDescription>修改内容后保存，所有字段可选（仅更新修改过的字段）</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {error && (
            <div className="p-3 bg-destructive/10 text-destructive text-sm rounded-lg">{error}</div>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs">标题</Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="标题" className="h-9" />
          </div>

          {renderExtraFields()}

          <div className="space-y-1.5">
            <Label className="text-xs">摘要</Label>
            <Textarea value={summary} onChange={e => setSummary(e.target.value)} placeholder="简要描述（可选）" rows={2} className="resize-none" />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">正文</Label>
            <RichTextEditor value={body} onChange={setBody} placeholder="正文内容" />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">标签</Label>
            <div className="flex gap-2">
              <Input value={tagInput} onChange={e => setTagInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddTag() } }}
                placeholder="输入标签后按回车" className="h-9 flex-1" />
              <Button type="button" variant="outline" size="sm" onClick={handleAddTag} className="gap-1">
                <Plus className="w-3.5 h-3.5" />添加
              </Button>
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {tags.map(tag => (
                  <Badge key={tag} variant="secondary" className="text-xs font-normal gap-1 bg-secondary/50">
                    {tag}
                    <button onClick={() => handleRemoveTag(tag)} className="hover:text-destructive"><X className="w-3 h-3" /></button>
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>取消</Button>
          <Button onClick={handleSave} disabled={saving || !title.trim()} className="gap-2">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {saving ? '保存中...' : '保存修改'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
