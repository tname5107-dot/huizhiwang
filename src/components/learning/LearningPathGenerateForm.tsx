// LearningPathGenerateForm — AI 学习路径生成表单
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { Sparkles, Loader2, Lightbulb } from 'lucide-react'

interface Props {
  onGenerate: (topic: string, difficulty: string) => Promise<any>
  generating: boolean
  className?: string
}

const DIFFICULTY_OPTIONS = [
  { value: 'beginner', label: '入门', desc: '适合零基础学习者' },
  { value: 'intermediate', label: '中级', desc: '有一定基础，希望系统学习' },
  { value: 'advanced', label: '进阶', desc: '深入学习，掌握高级主题' },
]

const EXAMPLE_TOPICS = [
  '高等数学中的微积分基础',
  '机器学习入门：从线性回归到神经网络',
  '英语学术写作技巧',
  'Python 数据分析实战',
  '中国古代文学史',
]

export function LearningPathGenerateForm({ onGenerate, generating, className }: Props) {
  const [topic, setTopic] = useState('')
  const [difficulty, setDifficulty] = useState('intermediate')

  const handleSubmit = async () => {
    if (!topic.trim() || generating) return
    await onGenerate(topic.trim(), difficulty)
    setTopic('')
  }

  return (
    <div className={cn('space-y-4', className)}>
      <div className="space-y-2">
        <label className="text-sm font-medium">你想学习什么？</label>
        <Textarea
          value={topic}
          onChange={e => setTopic(e.target.value)}
          placeholder="输入你想学习的主题或技能，AI 将为你规划学习路径..."
          rows={2}
          className="resize-none"
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              handleSubmit()
            }
          }}
        />
      </div>

      {/* Difficulty selector */}
      <div className="space-y-1.5">
        <label className="text-xs text-muted-foreground">难度级别</label>
        <div className="flex gap-2">
          {DIFFICULTY_OPTIONS.map(opt => (
            <button
              key={opt.value}
              onClick={() => setDifficulty(opt.value)}
              className={cn(
                'flex-1 text-left p-2 rounded-lg border text-xs transition-colors',
                difficulty === opt.value
                  ? 'border-primary bg-primary/5 text-primary'
                  : 'border-border hover:border-primary/30 text-muted-foreground'
              )}
            >
              <div className="font-medium">{opt.label}</div>
              <div className="text-[10px] opacity-70 mt-0.5">{opt.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Generate button */}
      <Button
        onClick={handleSubmit}
        disabled={!topic.trim() || generating}
        className="w-full gap-2"
      >
        {generating ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Sparkles className="w-4 h-4" />
        )}
        {generating ? 'AI 正在规划学习路径...' : '生成学习路径'}
      </Button>

      {/* Example topics */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
          <Lightbulb className="w-3 h-3" />
          试试这些主题
        </div>
        <div className="flex flex-wrap gap-1">
          {EXAMPLE_TOPICS.map(t => (
            <button
              key={t}
              onClick={() => setTopic(t)}
              className="text-[10px] px-2 py-0.5 rounded-full bg-secondary/50 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            >
              {t}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
