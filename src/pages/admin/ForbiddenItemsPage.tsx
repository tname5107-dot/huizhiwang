import { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Plus, Trash2, Edit3, Ban, Power, PowerOff } from 'lucide-react'

interface ForbiddenItem {
  id: string
  name: string
  description: string
  match_type: 'regex' | 'phrase'
  match_value: string
  is_active: boolean
}

const MATCH_TYPE_LABELS: Record<string, string> = { regex: '正则表达式', phrase: '短语匹配' }

export function ForbiddenItemsPage() {
  const [items, setItems] = useState<ForbiddenItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({ name: '', description: '', match_type: 'phrase' as 'regex' | 'phrase', match_value: '' })

  const fetchItems = () => {
    setLoading(true)
    fetch('/api/admin/forbidden-items')
      .then(r => r.json())
      .then(data => { setItems(data); setLoading(false) })
      .catch(() => setLoading(false))
  }

  useEffect(() => { fetchItems() }, [])

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.match_value.trim()) return
    const method = editingId ? 'PUT' : 'POST'
    const url = editingId ? `/api/admin/forbidden-items/${editingId}` : '/api/admin/forbidden-items'
    await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    setForm({ name: '', description: '', match_type: 'phrase', match_value: '' })
    setShowForm(false)
    setEditingId(null)
    fetchItems()
  }

  const handleToggle = async (item: ForbiddenItem) => {
    await fetch(`/api/admin/forbidden-items/${item.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !item.is_active }),
    })
    fetchItems()
  }

  const handleDelete = async (id: string) => {
    await fetch(`/api/admin/forbidden-items/${id}`, { method: 'DELETE' })
    fetchItems()
  }

  const handleEdit = (item: ForbiddenItem) => {
    setForm({ name: item.name, description: item.description || '', match_type: item.match_type, match_value: item.match_value })
    setEditingId(item.id)
    setShowForm(true)
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold font-[family-name:var(--font-heading)] flex items-center gap-2">
          <Ban className="w-6 h-6 text-primary" />
          禁止项管理
        </h1>
        <Button onClick={() => { setShowForm(!showForm); setEditingId(null); setForm({ name: '', description: '', match_type: 'phrase', match_value: '' }) }} className="gap-1.5" size="sm">
          <Plus className="w-4 h-4" />
          添加禁止项
        </Button>
      </div>

      {showForm && (
        <Card className="border-0 shadow-sm mb-4">
          <CardContent className="p-4 space-y-3">
            <Input placeholder="规则名称" value={form.name} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm(p => ({ ...p, name: e.target.value }))} className="bg-secondary/20 border-0" />
            <Textarea placeholder="规则描述（可选）" value={form.description} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setForm(p => ({ ...p, description: e.target.value }))} rows={2} className="bg-secondary/20 border-0 resize-none" />
            <div className="grid grid-cols-2 gap-3">
              <Select value={form.match_type} onValueChange={(v: string | null) => setForm(p => ({ ...p, match_type: (v || 'phrase') as 'regex' | 'phrase' }))}>
                <SelectTrigger className="bg-secondary/20 border-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="phrase">短语匹配</SelectItem>
                  <SelectItem value="regex">正则表达式</SelectItem>
                </SelectContent>
              </Select>
              <Input placeholder={form.match_type === 'regex' ? '如: 1[3-9]\\d{9}' : '如: 联系方式'} value={form.match_value} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm(p => ({ ...p, match_value: e.target.value }))} className="bg-secondary/20 border-0" />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => { setShowForm(false); setEditingId(null) }}>取消</Button>
              <Button size="sm" onClick={handleSubmit}>{editingId ? '更新' : '添加'}</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="animate-pulse border-0 shadow-sm">
              <CardContent className="p-4 h-12" />
            </Card>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">暂无禁止项</div>
      ) : (
        <div className="space-y-1">
          {items.map(item => (
            <Card key={item.id} className={`border-0 shadow-sm ${!item.is_active ? 'opacity-50' : ''}`}>
              <CardContent className="p-3 flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">{item.name}</span>
                      <Badge variant="secondary" className="text-xs font-normal">{MATCH_TYPE_LABELS[item.match_type]}</Badge>
                      {!item.is_active && <Badge className="text-xs font-normal bg-gray-500/15 text-gray-500">已禁用</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground truncate max-w-md mt-0.5">
                      {item.match_type === 'regex' ? `正则: ${item.match_value}` : `短语: ${item.match_value}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleToggle(item)} title={item.is_active ? '禁用' : '启用'}>
                    {item.is_active ? <PowerOff className="w-3.5 h-3.5" /> : <Power className="w-3.5 h-3.5" />}
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(item)}>
                    <Edit3 className="w-3.5 h-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(item.id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
