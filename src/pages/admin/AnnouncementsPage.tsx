import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Megaphone, Trash2, Edit3, X, Check, EyeOff } from 'lucide-react'

interface Announcement {
  id: string
  title: string
  content: string
  priority: number
  active: boolean
  author: { id: string; username: string; avatar: string }
  createdAt: string
  updatedAt: string
}

export function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({ title: '', content: '', priority: 0, active: true })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const fetchAll = useCallback(() => {
    setLoading(true)
    fetch('/api/admin/announcements')
      .then(r => r.json())
      .then(data => { setAnnouncements(data); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  useEffect(() => { fetchAll() }, [fetchAll])

  const resetForm = () => {
    setForm({ title: '', content: '', priority: 0, active: true })
    setEditingId(null)
    setError('')
  }

  const handleEdit = (a: Announcement) => {
    setForm({ title: a.title, content: a.content, priority: a.priority, active: a.active })
    setEditingId(a.id)
    setError('')
  }

  const handleSave = async () => {
    if (!form.title.trim() || !form.content.trim()) {
      setError('标题和内容不能为空')
      return
    }
    setSaving(true)
    setError('')
    const url = editingId
      ? `/api/admin/announcements/${editingId}`
      : '/api/admin/announcements'
    const method = editingId ? 'PUT' : 'POST'
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    if (res.ok) {
      resetForm()
      fetchAll()
    } else {
      const data = await res.json().catch(() => ({}))
      setError(data.error || '保存失败')
    }
    setSaving(false)
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('确定要删除该公告吗？')) return
    const res = await fetch(`/api/admin/announcements/${id}`, { method: 'DELETE' })
    if (res.ok) {
      setAnnouncements(prev => prev.filter(a => a.id !== id))
    }
  }

  const handleToggleActive = async (a: Announcement) => {
    const res = await fetch(`/api/admin/announcements/${a.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !a.active }),
    })
    if (res.ok) {
      setAnnouncements(prev => prev.map(x => x.id === a.id ? { ...x, active: !a.active } : x))
    }
  }

  if (loading) {
    return (
      <div>
        <h1 className="text-2xl font-bold mb-4 font-heading">公告管理</h1>
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i} className="animate-pulse mb-3">
            <CardContent className="p-5 space-y-2">
              <div className="h-3 bg-muted rounded w-16" />
              <div className="h-5 bg-muted rounded w-2/3" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4 font-heading">公告管理</h1>

      {/* Create / Edit form */}
      <Card className="mb-6">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-primary" />
            <h2 className="font-semibold">{editingId ? '编辑公告' : '发布新公告'}</h2>
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-medium">标题 <span className="text-destructive">*</span></Label>
            <Input
              value={form.title}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, title: e.target.value }))}
              placeholder="公告标题"
              className="bg-secondary/20 border-0"
              maxLength={200}
            />
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-medium">内容 <span className="text-destructive">*</span></Label>
            <Textarea
              value={form.content}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setForm(f => ({ ...f, content: e.target.value }))}
              placeholder="公告内容（支持纯文本）"
              rows={4}
              className="bg-secondary/20 border-0"
            />
          </div>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <Label className="text-sm">优先级</Label>
              <Input
                type="number"
                value={form.priority}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, priority: parseInt(e.target.value) || 0 }))}
                className="w-20 bg-secondary/20 border-0"
                min={0}
                max={99}
              />
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant={form.active ? 'default' : 'outline'}
                size="sm"
                onClick={() => setForm(f => ({ ...f, active: !f.active }))}
              >
                {form.active ? <><Check className="w-3.5 h-3.5" /> 已发布</> : <><EyeOff className="w-3.5 h-3.5" /> 暂存</>}
              </Button>
            </div>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-2">
            <Button onClick={handleSave} disabled={saving} className="gap-1.5">
              {saving ? '保存中...' : <><Check className="w-4 h-4" />{editingId ? '更新' : '发布'}</>}
            </Button>
            {editingId && (
              <Button variant="outline" onClick={resetForm} className="gap-1.5">
                <X className="w-4 h-4" />取消
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* List */}
      {announcements.length === 0 ? (
        <div className="text-center py-16">
          <Megaphone className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-muted-foreground">还没有公告</p>
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map(a => (
            <Card key={a.id} className={`${!a.active ? 'opacity-60' : ''}`}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-medium">{a.title}</h3>
                      {a.active ? (
                        <Badge className="text-xs font-normal bg-[#00FF88]/[0.08] text-[#00FF88] border-[#00FF88]/25">
                          展示中
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-xs font-normal">已隐藏</Badge>
                      )}
                      {a.priority > 0 && (
                        <Badge variant="secondary" className="text-xs font-normal">
                          优先级 {a.priority}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2">{a.content}</p>
                    <p className="text-xs text-muted-foreground mt-2">
                      {new Date(a.createdAt).toLocaleDateString('zh-CN')} · {a.author.username}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-3">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleToggleActive(a)} title={a.active ? '隐藏' : '显示'}>
                      {a.active ? <X className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(a)} title="编辑">
                      <Edit3 className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(a.id)} title="删除">
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
