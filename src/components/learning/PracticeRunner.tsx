import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Info,
  Loader2,
  RotateCcw,
  Timer,
  X,
  XCircle,
} from 'lucide-react'
import { ChemText, SmilesStructure } from '@/components/chemistry'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

/**
 * 分节练习：一题一屏，点选即判。
 * 判分与答案都在服务端，前端只负责收集作答并把 {correct, answer, analysis} 呈现出来。
 */

const PRACTICE_SIZE = 10

const TYPE_LABELS: Record<string, string> = {
  single: '单选',
  multi: '多选',
  fill: '填空',
  judge: '判断',
  calc: '计算',
  structure: '结构式',
  mechanism: '机理',
  experiment: '实验',
}

const STAGE_LABELS: Record<string, string> = {
  junior: '初中',
  senior: '高中',
  college: '大学',
}

interface PracticeKp {
  id: string
  code: string
  title: string
  stage: string
  isPrimary: boolean
}

interface PracticeQuestion {
  id: string
  type: string
  stem: string
  options: { key: string; content: string }[]
  media?: { smiles?: string[]; images?: string[] }
  difficulty: number
  source?: string
  examYear?: number
  blankCount: number
  kps: PracticeKp[]
}

interface QuestionAnswer {
  value?: string | string[] | boolean
  blanks?: string[]
}

interface BlankFeedback {
  index: number
  expected: string
  given: string
  correct: boolean
  hint?: string
}

interface AnswerResponse {
  correct: boolean
  answer: QuestionAnswer
  analysis?: string
  blanks: BlankFeedback[]
  score: number
  saved: boolean
  attemptId: string | null
}

interface AnsweredItem {
  question: PracticeQuestion
  result: AnswerResponse
  chosen: string
  giveUp: boolean
}

type Phase = 'loading' | 'answering' | 'judging' | 'feedback' | 'report' | 'error'
type AnswerMode = 'single' | 'multi' | 'judge' | 'blanks' | 'text'

function answerModeOf(question: PracticeQuestion): AnswerMode {
  if (question.type === 'multi') return 'multi'
  // 判断题按类型判，不看 options：有些判断题把「正确 / 错误」也写成了选项
  if (question.type === 'judge') return 'judge'
  if (question.options.length > 0) return 'single'
  if (question.blankCount > 0) return 'blanks'
  return 'text'
}

function formatAnswer(answer: QuestionAnswer | undefined): string {
  if (!answer) return '—'
  if (Array.isArray(answer.blanks)) {
    return answer.blanks.join('；')
  }
  if (typeof answer.value === 'boolean') return answer.value ? '正确' : '错误'
  if (Array.isArray(answer.value)) return answer.value.join('、')
  if (answer.value === undefined || answer.value === null || answer.value === '') return '—'
  return String(answer.value)
}

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return `${minutes}:${String(rest).padStart(2, '0')}`
}

function primaryKp(question: PracticeQuestion): PracticeKp | undefined {
  return question.kps.find(kp => kp.isPrimary) ?? question.kps[0]
}

function DifficultyDots({ value }: { value: number }) {
  return (
    <span className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
      难度
      <span className="flex gap-1">
        {[0, 1, 2, 3, 4].map(i => (
          <span
            key={i}
            className={cn('h-1.5 w-1.5 rounded-full', i < value ? 'bg-primary-deep' : 'bg-border')}
          />
        ))}
      </span>
    </span>
  )
}

export function PracticeRunner({ stage, kpCode }: { stage: string; kpCode: string }) {
  const [nonce, setNonce] = useState(0)
  const [phase, setPhase] = useState<Phase>('loading')
  const [items, setItems] = useState<PracticeQuestion[]>([])
  const [attemptId, setAttemptId] = useState<string | null>(null)
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<string[]>([])
  const [blankInputs, setBlankInputs] = useState<string[]>([''])
  const [feedback, setFeedback] = useState<{ result: AnswerResponse; giveUp: boolean; chosen: string } | null>(null)
  const [answered, setAnswered] = useState<AnsweredItem[]>([])
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState('')
  const startedAtRef = useRef(Date.now())
  const questionStartedAtRef = useRef(Date.now())
  const blankRefs = useRef<Record<number, HTMLInputElement | null>>({})
  const activeBlankRef = useRef(0)

  const current = items[index] ?? null
  const mode = current ? answerModeOf(current) : 'single'

  // ── 组题：换学段 / 换知识点 / 重新开始都会重新抽题 ──
  useEffect(() => {
    const controller = new AbortController()
    setPhase('loading')
    setError('')
    setItems([])
    setAnswered([])
    setFeedback(null)
    setSelected([])
    setIndex(0)
    setElapsed(0)

    const body: Record<string, unknown> = { size: PRACTICE_SIZE }
    if (stage !== 'all') body.stage = stage
    if (kpCode) body.kp = kpCode

    fetch('/api/practice/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
      .then(async res => {
        const data = (await res.json().catch(() => ({}))) as { error?: string; items?: PracticeQuestion[]; attemptId?: string | null }
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`)
        return data
      })
      .then(data => {
        if (controller.signal.aborted) return
        const list = data.items ?? []
        if (list.length === 0) {
          setError('当前筛选下暂无题目，换个学段或清除知识点筛选再试')
          setPhase('error')
          return
        }
        setItems(list)
        setAttemptId(data.attemptId ?? null)
        setBlankInputs(Array(list[0].blankCount || 1).fill(''))
        startedAtRef.current = Date.now()
        questionStartedAtRef.current = Date.now()
        setPhase('answering')
      })
      .catch(err => {
        if (controller.signal.aborted) return
        console.error('[practice] 组题失败:', err)
        setError(err instanceof Error ? err.message : '组题失败，请确认后端已启动')
        setPhase('error')
      })

    return () => controller.abort()
  }, [stage, kpCode, nonce])

  // ── 用时：只在答题过程中走秒，交卷后定格 ──
  useEffect(() => {
    if (phase !== 'answering' && phase !== 'judging' && phase !== 'feedback') return
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000))
    }, 500)
    return () => window.clearInterval(timer)
  }, [phase])

  const submit = useCallback(
    async (payload: { value?: string | string[] | boolean; blanks?: string[]; giveUp?: boolean }) => {
      if (!current) return
      const chosen = describeAnswer(payload, mode)
      setPhase('judging')
      setError('')
      const durationSec = Math.max(1, Math.round((Date.now() - questionStartedAtRef.current) / 1000))

      try {
        const res = await fetch('/api/practice/answer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            questionId: current.id,
            attemptId,
            durationSec,
            giveUp: !!payload.giveUp,
            answer: { value: payload.value, blanks: payload.blanks },
          }),
        })
        const data = (await res.json().catch(() => ({}))) as AnswerResponse & { error?: string }
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`)

        setFeedback({ result: data, giveUp: !!payload.giveUp, chosen })
        setAnswered(prev => [...prev, { question: current, result: data, chosen, giveUp: !!payload.giveUp }])
        setPhase('feedback')
      } catch (err) {
        console.error('[practice] 判分失败:', err)
        setError(err instanceof Error ? err.message : '判分失败，请稍后重试')
        setPhase('answering')
      }
    },
    [attemptId, current, mode]
  )

  const goNext = useCallback(() => {
    const nextIndex = index + 1
    if (nextIndex >= items.length) {
      const durationSec = Math.max(
        1,
        Math.round((Date.now() - startedAtRef.current) / 1000)
      )
      setElapsed(durationSec)
      setPhase('report')
      if (attemptId) {
        fetch(`/api/practice/attempts/${attemptId}/finish`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ durationSec }),
        }).catch(err => console.error('[practice] 交卷失败:', err))
      }
      return
    }
    setIndex(nextIndex)
    setSelected([])
    setFeedback(null)
    setBlankInputs(Array(items[nextIndex].blankCount || 1).fill(''))
    questionStartedAtRef.current = Date.now()
    setPhase('answering')
  }, [attemptId, index, items])

  // 反馈面板按 Enter 直接下一题，键盘用户不用去点按钮
  useEffect(() => {
    if (phase !== 'feedback') return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter') return
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'BUTTON'].includes(target.tagName)) return
      event.preventDefault()
      goNext()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [phase, goNext])

  const handleOption = (key: string) => {
    if (phase !== 'answering') return
    if (mode === 'multi') {
      setSelected(prev => (prev.includes(key) ? prev.filter(item => item !== key) : [...prev, key]))
      return
    }
    setSelected([key])
    void submit({ value: key })
  }

  const handleBlankSubmit = () => {
    if (mode === 'text') {
      void submit({ value: blankInputs[0] ?? '' })
      return
    }
    void submit({ blanks: blankInputs })
  }

  const updateBlank = (position: number, value: string) => {
    setBlankInputs(prev => {
      const next = [...prev]
      next[position] = value
      return next
    })
  }

  /**
   * 手机端快捷插入化学上下标/箭头，避免硬打上标。
   * 关键：按钮用 onPointerDown preventDefault 保持输入框焦点，
   * 否则点一下按钮输入框失焦，接着键入的字符会丢（手机上还会收起键盘）。
   */
  const insertSymbol = (symbol: string) => {
    const position = activeBlankRef.current
    const el = blankRefs.current[position]
    const current = el?.value ?? blankInputs[position] ?? ''
    const start = el?.selectionStart ?? current.length
    const end = el?.selectionEnd ?? current.length
    const next = current.slice(0, start) + symbol + current.slice(end)
    const caret = start + symbol.length
    if (el) {
      // 先同步写 DOM 并定光标，避免 React 重渲染把光标挪到末尾
      el.focus()
      el.value = next
      el.setSelectionRange(caret, caret)
      // 仅当用户还没继续键入时才补校正，否则会把光标拉回旧位置
      requestAnimationFrame(() => {
        if (document.activeElement === el && el.value === next) el.setSelectionRange(caret, caret)
      })
    }
    updateBlank(position, next)
  }

  if (phase === 'loading') {
    return (
      <div className="space-y-3">
        <div className="h-1.5 w-full animate-pulse rounded-full bg-muted/60" />
        <div className="h-64 animate-pulse rounded-xl border border-border/70 bg-muted/30" />
      </div>
    )
  }

  if (phase === 'error') {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/[0.04] p-5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
        <div className="min-w-0">
          <p className="text-[14.5px] leading-[1.7] text-foreground">{error}</p>
          <button
            type="button"
            onClick={() => setNonce(value => value + 1)}
            className="mt-2 text-[13px] font-medium text-destructive hover:underline"
          >
            重新抽题
          </button>
        </div>
      </div>
    )
  }

  if (phase === 'report') {
    return (
      <PracticeReport
        answered={answered}
        total={items.length}
        duration={elapsed}
        recorded={!!attemptId}
        onRestart={() => setNonce(value => value + 1)}
      />
    )
  }

  if (!current) return null

  const kp = primaryKp(current)
  const correctKeys = (() => {
    const value = feedback?.result.answer.value
    if (Array.isArray(value)) return value
    if (typeof value === 'string') return [value]
    return []
  })()
  const progress = ((index + (phase === 'feedback' ? 1 : 0)) / items.length) * 100
  const correctCount = answered.filter(item => item.result.correct).length
  const wrongCount = answered.length - correctCount

  return (
    <div className="mx-auto max-w-[46rem] space-y-4">
      {/* 进度与用时 */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[13px] text-muted-foreground">第</span>
            <span className="font-heading text-[21px] leading-none font-semibold tabular-nums">
              {index + 1}
            </span>
            <span className="text-[13px] text-muted-foreground">/ {items.length} 题</span>
          </div>
          <div className="flex items-center gap-4 text-[13px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Timer className="h-3.5 w-3.5" />
              {formatDuration(elapsed)}
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <CheckCircle2 className="h-3.5 w-3.5 text-jade" />
              {correctCount}
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <XCircle className="h-3.5 w-3.5 text-destructive" />
              {wrongCount}
            </span>
          </div>
        </div>
        <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {!attemptId && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/[0.06] px-4 py-2.5 text-[13px] leading-[1.7] text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>
            未登录：可以正常作答与判分，但成绩、错题本与知识点掌握度不会保存。
            <Link to="/login" className="ml-1 font-medium text-primary-deep hover:underline">
              去登录
            </Link>
          </span>
        </p>
      )}

      {error && phase === 'answering' && (
        <p className="rounded-lg border border-destructive/30 bg-destructive/[0.05] px-4 py-2.5 text-[13px] text-destructive">
          {error}
        </p>
      )}

      <article className="rounded-xl border border-border bg-card px-5 py-6 sm:px-7">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Badge variant="secondary" className="rounded-md px-1.5 text-[11.5px] font-normal">
            {TYPE_LABELS[current.type] ?? current.type}
          </Badge>
          {kp && (
            <Badge variant="outline" className="rounded-md px-1.5 text-[11.5px] font-normal">
              {STAGE_LABELS[kp.stage] ?? kp.stage}
            </Badge>
          )}
          <DifficultyDots value={current.difficulty} />
          {kp && (
            <span className="flex w-full items-center gap-1.5 text-[12.5px] text-muted-foreground sm:ml-auto sm:w-auto">
              {kp.code} · {kp.title}
            </span>
          )}
        </header>

        <div className="mt-4">
          <ChemText text={current.stem} className="chem-reading" />
        </div>

        {mode === 'single' || mode === 'multi' ? (
          <div className="mt-5 grid gap-2.5">
            {current.options.map(option => {
              const isChosen = selected.includes(option.key)
              const isCorrectKey = phase === 'feedback' && correctKeys.includes(option.key)
              const isWrongChosen = phase === 'feedback' && isChosen && !feedback?.result.correct
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => handleOption(option.key)}
                  disabled={phase !== 'answering'}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left transition-colors',
                    isCorrectKey
                      ? 'border-jade/50 bg-jade/[0.08]'
                      : isWrongChosen
                        ? 'border-destructive/50 bg-destructive/[0.06]'
                        : isChosen
                          ? 'border-primary/50 bg-primary/[0.06]'
                          : 'border-border bg-card hover:border-primary/40 hover:bg-muted/40',
                    phase !== 'answering' && 'cursor-default'
                  )}
                >
                  <span
                    className={cn(
                      'mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[12.5px] font-semibold',
                      isCorrectKey
                        ? 'border-jade/40 bg-jade/15 text-jade'
                        : isWrongChosen
                          ? 'border-destructive/40 bg-destructive/10 text-destructive'
                          : 'border-border bg-card text-primary-deep'
                    )}
                  >
                    {option.key}
                  </span>
                  <ChemText
                    text={option.content}
                    inline
                    className="min-w-0 flex-1 overflow-x-auto text-[15.5px] leading-[1.75]"
                  />
                  {isCorrectKey && <Check className="mt-1 h-4 w-4 shrink-0 text-jade" />}
                  {isWrongChosen && <X className="mt-1 h-4 w-4 shrink-0 text-destructive" />}
                </button>
              )
            })}
            {mode === 'multi' && phase === 'answering' && (
              <div className="mt-1 flex items-center justify-between gap-3">
                <span className="text-[12.5px] text-muted-foreground">多选题：选好后提交</span>
                <Button className="h-9" onClick={() => void submit({ value: selected })} disabled={selected.length === 0}>
                  提交选择（{selected.length}）
                </Button>
              </div>
            )}
          </div>
        ) : null}

        {mode === 'judge' ? (
          <div className="mt-5 flex flex-wrap gap-2.5">
            {[
              { value: true, label: '正确', icon: Check },
              { value: false, label: '错误', icon: X },
            ].map(option => {
              const isChosen = !!feedback && !feedback.giveUp && feedback.chosen === option.label
              const isAnswer = phase === 'feedback' && feedback?.result.answer.value === option.value
              const isWrongChosen = isChosen && !isAnswer
              return (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => void submit({ value: option.value })}
                  disabled={phase !== 'answering'}
                  className={cn(
                    'inline-flex h-11 min-w-[8rem] items-center justify-center gap-2 rounded-lg border px-5 text-[15px] transition-colors',
                    isAnswer
                      ? 'border-jade/50 bg-jade/[0.08] text-foreground'
                      : isWrongChosen
                        ? 'border-destructive/50 bg-destructive/[0.06]'
                        : 'border-border bg-card hover:border-primary/40 hover:bg-muted/40'
                  )}
                >
                  <option.icon
                    className={cn(
                      'h-4 w-4',
                      isAnswer ? 'text-jade' : isWrongChosen ? 'text-destructive' : 'text-muted-foreground'
                    )}
                  />
                  {option.label}
                </button>
              )
            })}
          </div>
        ) : null}

        {mode === 'blanks' || mode === 'text' ? (
          <div className="mt-5 space-y-2.5">
            {Array.from({ length: mode === 'text' ? 1 : Math.max(current.blankCount, 1) }).map((_, position) => {
              const blankFeedback = feedback?.result.blanks.find(blank => blank.index === position)
              return (
                <div key={position} className="flex items-start gap-3">
                  <span className="mt-2.5 w-5 shrink-0 text-right font-mono text-[12.5px] text-muted-foreground">
                    {mode === 'text' ? '答' : position + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Input
                      ref={el => { blankRefs.current[position] = el }}
                      onFocus={() => { activeBlankRef.current = position }}
                      value={blankInputs[position] ?? ''}
                      onChange={event => updateBlank(position, event.target.value)}
                      onKeyDown={event => {
                        if (event.key !== 'Enter') return
                        event.preventDefault()
                        handleBlankSubmit()
                      }}
                      disabled={phase !== 'answering'}
                      placeholder={mode === 'text' ? '填写答案，Enter 提交' : `第 ${position + 1} 空，Enter 提交`}
                      aria-invalid={blankFeedback ? !blankFeedback.correct : undefined}
                      className="h-10 text-[15px]"
                    />
                    {blankFeedback && !blankFeedback.correct && (
                      <p className="mt-1 text-[12.5px] text-destructive">
                        {blankFeedback.hint ?? '与标准答案不一致'}
                        {blankFeedback.expected && (
                          <span className="text-muted-foreground">
                            　参考答案：
                            <ChemText text={blankFeedback.expected} inline />
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                </div>
              )
            })}
            {phase === 'answering' && (
              <div className="rounded-lg border border-dashed border-border bg-muted/30 px-3 py-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[12px] text-muted-foreground">快捷符号</span>
                  {['⁺', '⁻', '²', '³', '₂', '₃', '₄', '→', '↑', '↓', '^', '='].map(symbol => (
                    <button
                      key={symbol}
                      type="button"
                      // 阻止默认行为：不让输入框失焦、不让手机收起键盘
                      onPointerDown={e => e.preventDefault()}
                      onMouseDown={e => e.preventDefault()}
                      onClick={() => insertSymbol(symbol)}
                      className="flex h-7 min-w-[1.9rem] items-center justify-center rounded-md border border-border bg-card px-1.5 text-[13px] text-foreground transition-colors hover:border-primary/50 hover:text-primary-deep"
                    >
                      {symbol}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[11.5px] leading-[1.6] text-muted-foreground">
                  手机可直接输入 Fe3+、3H2O、Fe³⁺ 等，电荷写在上标、右上角或括号里都算对
                </p>
              </div>
            )}
            {phase === 'answering' && (
              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-[12.5px] text-muted-foreground">
                  按 Enter 或点右侧按钮提交
                </span>
                <Button className="h-9" onClick={handleBlankSubmit}>
                  提交答案
                </Button>
              </div>
            )}
          </div>
        ) : null}

        {phase === 'answering' && (
          <div className="mt-5 flex items-center justify-between gap-3 border-t border-border/70 pt-3.5">
            <button
              type="button"
              onClick={() => void submit({ giveUp: true })}
              className="text-[13px] text-muted-foreground transition-colors hover:text-destructive"
            >
              我不会，直接看解析
            </button>
            <span className="text-[12px] text-muted-foreground">答错自动进错题本</span>
          </div>
        )}

        {phase === 'judging' && (
          <p className="mt-4 inline-flex items-center gap-2 text-[13px] text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            正在判分…
          </p>
        )}
      </article>

      {phase === 'feedback' && feedback && (
        <article className="rounded-xl border border-border bg-card px-5 py-5 sm:px-6">
          <div
            className={cn(
              'flex items-center gap-2.5 rounded-lg px-4 py-2.5',
              feedback.result.correct ? 'bg-jade/[0.09] text-jade' : 'bg-destructive/[0.07] text-destructive'
            )}
          >
            {feedback.result.correct ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" />
            )}
            <span className="text-[14.5px] font-medium">
              {feedback.result.correct
                ? '回答正确'
                : feedback.giveUp
                  ? '已记为「不会」，答案与解析如下'
                  : '回答错误，答案与解析如下'}
            </span>
          </div>

          <div className="mt-3.5 grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg bg-muted/40 px-3.5 py-2.5">
              <div className="text-[12px] text-muted-foreground">我的答案</div>
              <div className="mt-1 text-[15px] leading-[1.7]">
                <ChemText text={feedback.chosen} inline />
              </div>
            </div>
            <div className="rounded-lg border border-jade/25 bg-jade/[0.06] px-3.5 py-2.5">
              <div className="text-[12px] text-jade">正确答案</div>
              <div className="mt-1 text-[15px] leading-[1.7]">
                <ChemText text={formatAnswer(feedback.result.answer)} inline />
              </div>
            </div>
          </div>

          {feedback.result.blanks.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {feedback.result.blanks.map(blank => (
                <li key={blank.index} className="flex flex-wrap items-center gap-2 text-[13px]">
                  <span className={cn('inline-flex h-4 w-4 items-center justify-center rounded-full', blank.correct ? 'bg-jade/15 text-jade' : 'bg-destructive/10 text-destructive')}>
                    {blank.correct ? <Check className="h-2.5 w-2.5" /> : <X className="h-2.5 w-2.5" />}
                  </span>
                  <span className="text-muted-foreground">第 {blank.index + 1} 空</span>
                  {!blank.correct && (
                    <>
                      <span className="text-muted-foreground">你的作答：</span>
                      <span>{blank.given || '（未填）'}</span>
                      <span className="text-muted-foreground">参考答案：</span>
                      <ChemText text={blank.expected} inline />
                      {blank.hint && <span className="text-destructive">（{blank.hint}）</span>}
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}

          {feedback.result.analysis && (
            <div className="mt-3.5 rounded-lg bg-muted/40 px-4 py-3">
              <div className="text-[12px] font-medium text-muted-foreground">解析</div>
              <ChemText text={feedback.result.analysis} className="chem-reading mt-1.5" />
            </div>
          )}

          {(current.media?.smiles?.length ?? 0) > 0 && (
            <div className="mt-3.5 flex flex-wrap gap-3">
              {(current.media?.smiles ?? []).map(smiles => (
                <SmilesStructure key={smiles} smiles={smiles} width={200} height={140} caption={smiles} />
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[12.5px] text-muted-foreground">
              {feedback.result.saved ? '本题已记录（答错已进错题本）' : '本题未记录：登录后自动累计错题本与掌握度'}
            </span>
            <Button className="h-9" onClick={goNext}>
              {index + 1 >= items.length ? '查看成绩' : '下一题'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </article>
      )}
    </div>
  )
}

function describeAnswer(
  payload: { value?: string | string[] | boolean; blanks?: string[]; giveUp?: boolean },
  mode: AnswerMode
): string {
  if (payload.giveUp) return '我不会'
  if (mode === 'blanks' || mode === 'text') {
    const values = payload.blanks?.length ? payload.blanks : [String(payload.value ?? '')]
    const cleaned = values.map(value => value.trim()).filter(Boolean)
    return cleaned.length > 0 ? cleaned.join('；') : '（未作答）'
  }
  const value = payload.value
  if (typeof value === 'boolean') return value ? '正确' : '错误'
  if (Array.isArray(value)) return value.length > 0 ? value.join('、') : '（未作答）'
  if (typeof value === 'string' && value) return value
  return '（未作答）'
}

function PracticeReport({
  answered,
  total,
  duration,
  recorded,
  onRestart,
}: {
  answered: AnsweredItem[]
  total: number
  duration: number
  recorded: boolean
  onRestart: () => void
}) {
  const correctCount = answered.filter(item => item.result.correct).length
  const wrongCount = answered.length - correctCount
  const answeredCount = answered.length
  const accuracy = total > 0 ? Math.round((correctCount / total) * 1000) / 10 : 0
  const score = accuracy

  const kpStats = useMemo(() => {
    const map = new Map<string, { key: string; code: string; title: string; total: number; correct: number }>()
    for (const item of answered) {
      const kp = primaryKp(item.question)
      const key = kp?.id ?? 'unknown'
      const stat = map.get(key) ?? {
        key,
        code: kp?.code ?? '—',
        title: kp?.title ?? '未标注知识点',
        total: 0,
        correct: 0,
      }
      stat.total += 1
      if (item.result.correct) stat.correct += 1
      map.set(key, stat)
    }
    return [...map.values()].sort((a, b) => a.correct / a.total - b.correct / b.total)
  }, [answered])

  return (
    <div className="mx-auto max-w-[46rem] space-y-5">
      <section className="rounded-2xl border border-border bg-card px-5 py-6 sm:px-7">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <div className="text-[13px] text-muted-foreground">本组得分</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-heading text-[46px] leading-none font-semibold tabular-nums">
                {Number.isInteger(score) ? score : score.toFixed(1)}
              </span>
              <span className="text-[14px] text-muted-foreground">/ 100</span>
            </div>
          </div>
          <dl className="grid grid-cols-3 gap-x-7 gap-y-1 text-center">
            <div>
              <dt className="text-[12px] text-muted-foreground">正确率</dt>
              <dd className="mt-1 text-[18px] font-medium tabular-nums">{accuracy}%</dd>
            </div>
            <div>
              <dt className="text-[12px] text-muted-foreground">用时</dt>
              <dd className="mt-1 text-[18px] font-medium tabular-nums">{formatDuration(duration)}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-muted-foreground">对 / 错</dt>
              <dd className="mt-1 text-[18px] font-medium tabular-nums">
                <span className="text-jade">{correctCount}</span>
                <span className="text-muted-foreground"> / </span>
                <span className="text-destructive">{wrongCount}</span>
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary" style={{ width: `${accuracy}%` }} />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-[12.5px] text-muted-foreground">
            {answeredCount < total
              ? `本组 ${total} 题，已答 ${answeredCount} 题`
              : `${total} 题全部作答`}
            {recorded ? ' · 成绩已记录' : ' · 未登录，成绩未保存'}
          </span>
          <div className="flex items-center gap-2">
            {!recorded && (
              <Link
                to="/login"
                className="text-[13px] font-medium text-primary-deep hover:underline"
              >
                登录以保存
              </Link>
            )}
            <Button className="h-9" onClick={onRestart}>
              <RotateCcw className="h-3.5 w-3.5" />
              再练一组
            </Button>
          </div>
        </div>
      </section>

      {kpStats.length > 0 && (
        <section className="rounded-xl border border-border bg-card px-5 py-5 sm:px-6">
          <h3 className="font-heading text-[16px] font-semibold">按知识点统计</h3>
          <div className="mt-3.5 space-y-3">
            {kpStats.map(stat => {
              const rate = stat.total > 0 ? stat.correct / stat.total : 0
              return (
                <div key={stat.key}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-[13.5px]">
                      {stat.title}
                      <span className="ml-2 font-mono text-[11.5px] text-muted-foreground">{stat.code}</span>
                    </span>
                    <span className="shrink-0 text-[12.5px] tabular-nums text-muted-foreground">
                      {stat.correct} / {stat.total}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        'h-full rounded-full',
                        rate >= 1 ? 'bg-jade' : rate > 0 ? 'bg-amber-500' : 'bg-destructive'
                      )}
                      style={{ width: `${Math.max(rate * 100, rate > 0 ? 8 : 0)}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      <section className="rounded-xl border border-border bg-card px-5 py-5 sm:px-6">
        <h3 className="font-heading text-[16px] font-semibold">逐题回顾</h3>
        <div className="mt-3 space-y-2.5">
          {answered.map((item, position) => {
            const kp = primaryKp(item.question)
            return (
              <details
                key={item.question.id}
                className="rounded-lg border border-border/80 bg-card px-4 py-3 [&_summary::-webkit-details-marker]:hidden"
                open={position === 0}
              >
                <summary className="flex cursor-pointer flex-wrap items-center gap-x-2.5 gap-y-1.5">
                  <span
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-full',
                      item.result.correct ? 'bg-jade/15 text-jade' : 'bg-destructive/10 text-destructive'
                    )}
                  >
                    {item.result.correct ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                  </span>
                  <span className="font-mono text-[12px] text-muted-foreground">
                    第 {position + 1} 题
                  </span>
                  <Badge variant="secondary" className="rounded-md px-1.5 text-[11px] font-normal">
                    {TYPE_LABELS[item.question.type] ?? item.question.type}
                  </Badge>
                  {kp && <span className="text-[12px] text-muted-foreground">{kp.title}</span>}
                  <span className="ml-auto flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
                    {item.chosen}
                    <ChevronDown className="h-3.5 w-3.5" />
                  </span>
                </summary>

                <div className="mt-3 space-y-3 border-t border-border/70 pt-3">
                  <ChemText text={item.question.stem} className="chem-reading" />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="rounded-lg bg-muted/40 px-3 py-2">
                      <div className="text-[11.5px] text-muted-foreground">我的答案</div>
                      <div className="mt-0.5 text-[14px] leading-[1.7]">
                        <ChemText text={item.chosen} inline />
                      </div>
                    </div>
                    <div className="rounded-lg border border-jade/25 bg-jade/[0.06] px-3 py-2">
                      <div className="text-[11.5px] text-jade">正确答案</div>
                      <div className="mt-0.5 text-[14px] leading-[1.7]">
                        <ChemText text={formatAnswer(item.result.answer)} inline />
                      </div>
                    </div>
                  </div>
                  {item.result.analysis && (
                    <div className="rounded-lg bg-muted/40 px-3.5 py-2.5">
                      <div className="text-[11.5px] text-muted-foreground">解析</div>
                      <ChemText text={item.result.analysis} className="chem-reading mt-1" />
                    </div>
                  )}
                </div>
              </details>
            )
          })}
        </div>
      </section>
    </div>
  )
}
