// AIQAPage — standalone AI Q&A page at /ai-qa
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { MessageCircle, PanelLeftClose, PanelLeft, Landmark } from 'lucide-react'
import { BrushRevealHeading } from '@/animations'
import { AIChatPanel } from '@/components/ai/AIChatPanel'
import { AIConversationList } from '@/components/ai/AIConversationList'
import { useAiStore } from '@/store/aiStore'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Figure } from '@/types'

export function AIQAPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [figures, setFigures] = useState<Figure[]>([])
  const [selectedFigureId, setSelectedFigureId] = useState<string>('')
  const { resetChat } = useAiStore()

  useEffect(() => {
    fetch('/api/figures?limit=50')
      .then(r => r.json())
      .then(d => setFigures(d.items || []))
      .catch(() => {})
  }, [])

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      {/* Page header */}
      <div className="flex items-center justify-between mb-4">
        <BrushRevealHeading as="h1" className="text-2xl font-bold font-heading flex items-center gap-2">
          <span className="tech-tag">智</span>
          AI 智能问答
        </BrushRevealHeading>
        <button
          onClick={() => { resetChat(); setSidebarOpen(!sidebarOpen) }}
          className="p-2 rounded-lg hover:bg-muted transition-colors"
          title={sidebarOpen ? '收起历史' : '展开历史'}
        >
          {sidebarOpen ? (
            <PanelLeftClose className="w-4 h-4 text-muted-foreground/65" />
          ) : (
            <PanelLeft className="w-4 h-4 text-muted-foreground/65" />
          )}
        </button>
      </div>

      {/* Figure selector */}
      <div className="flex items-center gap-3 mb-4">
        <Select value={selectedFigureId} onValueChange={setSelectedFigureId}>
          <SelectTrigger className="w-[220px]">
            <SelectValue placeholder="🤖 通用AI助手" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">🤖 通用AI助手</SelectItem>
            {figures.map(f => (
              <SelectItem key={f.id} value={f.id}>🧑 {f.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {selectedFigureId && figures.find(f => f.id === selectedFigureId) && (
          <Link to={`/figures/${selectedFigureId}`} className="text-xs text-[#00E5FF] hover:underline inline-flex items-center gap-1">
            <Landmark className="w-3 h-3" />
            查看主页
          </Link>
        )}
        <Link to="/figures" className="text-xs text-[#64748B] hover:text-[#00E5FF] ml-auto inline-flex items-center gap-1 transition-colors">
          <Landmark className="w-3 h-3" />
          进入名人堂 →
        </Link>
      </div>

      <div className="flex gap-0 rounded-xl border border-border/60 bg-card/60 backdrop-blur overflow-hidden" style={{ minHeight: 'calc(100vh - 200px)' }}>
        {/* Sidebar */}
        {sidebarOpen && (
          <div className="w-64 shrink-0 border-r border-border/50 bg-card/40">
            <AIConversationList />
          </div>
        )}

        {/* Main chat area */}
        <div className="flex-1 flex flex-col min-w-0">
          <AIChatPanel figureId={selectedFigureId || undefined} />
        </div>
      </div>
    </div>
  )
}
