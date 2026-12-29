// AIContextIndicator — shows what article/chapter is being discussed in the AI chat
import { X, BookOpen } from 'lucide-react'
import { useAiStore } from '@/store/aiStore'

export function AIContextIndicator() {
  const contextState = useAiStore(s => s.contextState)
  const setContextState = useAiStore(s => s.setContextState)

  if (!contextState) return null

  const label = contextState.currentChapter
    ? `${contextState.contentTitle} · 第${contextState.currentChapter}章 ${contextState.chapterTitle || ''}`
    : contextState.contentTitle

  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 mx-3 mt-2 bg-primary/5 border border-primary/15 rounded-lg text-xs text-primary/80">
      <BookOpen className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate flex-1">
        正在讨论：{label}
      </span>
      <button
        onClick={() => setContextState(null)}
        className="p-0.5 rounded hover:bg-primary/10 transition-colors shrink-0"
        title="清除上下文"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  )
}
