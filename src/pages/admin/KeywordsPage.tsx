import { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Trash2, Edit3, Hash } from 'lucide-react'

interface Keyword {
  id: string
  word: string
  severity: 'forbid' | 'suspect' | 'safe'
  category: string
}

const SEVERITY_LABELS: Record<string, string> = { forbid: '禁止', suspect: '可疑', safe: '安全' }
const SEVERITY_COLORS: Record<string, string> = {
  forbid: 'bg-red-500/15 text-red-600',
  suspect: 'bg-yellow-500/15 text-yellow-600',
  safe: 'bg-green-500/15 text-green-600',
}

export function KeywordsPage() {
  const [keywords, setKeywords] = useState<Keyword[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({ word: '', severity: 'suspect', category: '' })

  const fetchKeywords = () => {
    setLoading(true)
    fetch('/api/admin/keywords')
      .then(r => r.json())
      .then(data => { setKeywords(data); setLoading(false) })
      .catch(() => setLoading(false))
  }

  useEffect(() => { fetchKeywords() }, [])

  const handleSubmit = async () => {
    if (!form.word.trim()) return
    const method = editingId ? 'PUT' : 'POST'
    const url = editingId ? `/api/admin/keywords/${editingId}` : '/api/admin/keywords'
    await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    setForm({ word: '', severity: 'suspect', category: '' })
    setShowForm(false)
    setEditingId(null)
    fetchKeywords()
  }

  const handleDelete = async (id: string) => {
    await fetch(`/api/admin/keywords/${id}`, { method: 'DELETE' })
    fetchKeywords()
  }

  const handleEdit = (kw: Keyword) => {
    setForm({ word: kw.word, severity: kw.severity, category: kw.category || '' })
    setEditingId(kw.id)
    setShowForm(true)
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold font-[family-name:var(--font-heading)] flex items-center gap-2">
          <Hash className="w-6 h-6 text-primary" />
          关键词管理
        </h1>
        <Button onClick={() => { setShowForm(!showForm); setEditingId(null); setForm({ word: '', severity: 'suspect', category: '' }) }} className="gap-1.5" size="sm">
          <Plus className="w-4 h-4" />
          添加关键词
        </Button>
      </div>

      {showForm && (
        <Card className="border-0 shadow-sm mb-4">
          <CardContent className="p-4 space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <Input placeholder="关键词" value={form.word} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm(p => ({ ...p, word: e.target.value }))} className="bg-secondary/20 border-0" />
              <Select value={form.severity} onValueChange={(v: string | null) => setForm(p => ({ ...p, severity: (v || 'suspect') as Keyword['severity'] }))}>
                <SelectTrigger className="bg-secondary/20 border-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="forbid">禁止</SelectItem>
                  <SelectItem value="suspect">可疑</SelectItem>
                  <SelectItem value="safe">安全（白名单）</SelectItem>
                </SelectContent>
              </Select>
              <Input placeholder="分类（如：广告、涉政）" value={form.category} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm(p => ({ ...p, category: e.target.value }))} className="bg-secondary/20 border-0" />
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
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} className="animate-pulse border-0 shadow-sm">
              <CardContent className="p-4 h-10" />
            </Card>
          ))}
        </div>
      ) : keywords.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">暂无关键词</div>
      ) : (
        <div className="space-y-1">
          {keywords.map(kw => (
            <Card key={kw.id} className="border-0 shadow-sm">
              <CardContent className="p-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="font-medium text-sm">{kw.word}</span>
                  <Badge className={`text-xs font-normal ${SEVERITY_COLORS[kw.severity]}`}>
                    {SEVERITY_LABELS[kw.severity]}
                  </Badge>
                  {kw.category && <span className="text-xs text-muted-foreground">{kw.category}</span>}
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(kw)}>
                    <Edit3 className="w-3.5 h-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(kw.id)}>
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
