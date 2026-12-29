import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { CopyrightSection } from '@/components/content/CopyrightSection'
import { ContactSection } from '@/components/content/ContactSection'
import { ChemText, SmilesStructure } from '@/components/chemistry'
import {
  ArrowRight,
  Atom,
  BookMarked,
  BookOpen,
  ClipboardCheck,
  FlaskConical,
  GraduationCap,
  MessageCircleQuestion,
  PenLine,
  Sparkles,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const SEGMENTS = [
  {
    key: 'learn',
    label: '知识讲解',
    desc: '按教材章节梳理知识点，化学式、方程式与结构式原生渲染',
    icon: BookOpen,
    path: '/learn',
    status: '可用',
    tint: 'bg-primary/10 text-primary-deep',
  },
  {
    key: 'practice',
    label: '分节练习',
    desc: '按学段与知识点抽题，逐题判分并看解析',
    icon: PenLine,
    path: '/learn?tab=practice',
    status: '试做版',
    tint: 'bg-primary/10 text-primary-deep',
  },
  {
    key: 'exam',
    label: '模拟考试',
    desc: '自动组卷、计时交卷、判分与薄弱点定位',
    icon: ClipboardCheck,
    path: '',
    status: '即将上线',
    tint: 'bg-muted text-muted-foreground',
  },
  {
    key: 'ask',
    label: '化学答疑',
    desc: '针对题目上下文追问，讲清思路而不只给答案',
    icon: MessageCircleQuestion,
    path: '',
    status: '即将上线',
    tint: 'bg-muted text-muted-foreground',
  },
]

const STAGES = [
  { key: 'junior', label: '初中', items: ['入门概念', '常见物质', '基础计算'] },
  { key: 'senior', label: '高中', items: ['离子反应', '平衡与电化学', '有机基础'] },
  { key: 'college', label: '大学', items: ['结构化学', '热力学', '反应机理'] },
]

const FORMULA_SAMPLES = [
  { label: '离子方程式', tex: '$\\ce{MnO4- + 5Fe^2+ + 8H+ -> Mn^2+ + 5Fe^3+ + 4H2O}$' },
  { label: '可逆反应', tex: '$\\ce{N2(g) + 3H2(g) <=> 2NH3(g)}\\quad \\Delta H = -92.4\\ \\text{kJ/mol}$' },
  { label: '条件标注', tex: '$\\ce{2H2O2 ->[\\ce{MnO2}] 2H2O + O2 ^}$' },
]

const STRUCTURE_SAMPLES = [
  { name: '乙醇', smiles: 'CCO' },
  { name: '乙酸乙酯', smiles: 'CCOC(C)=O' },
  { name: '苯', smiles: 'c1ccccc1' },
]

export function HomePage() {
  const navigate = useNavigate()
  const [questionTotal, setQuestionTotal] = useState<number | null>(null)
  const [kpTotal, setKpTotal] = useState<number | null>(null)

  useEffect(() => {
    fetch('/api/questions?limit=1')
      .then(r => r.json())
      .then((data: { total?: number }) => setQuestionTotal(data.total ?? 0))
      .catch(() => {})
    fetch('/api/questions/kps')
      .then(r => r.json())
      .then((data: { items?: unknown[] }) => {
        if (Array.isArray(data.items)) setKpTotal(data.items.length)
      })
      .catch(() => {})
  }, [])

  const STATS = [
    { value: questionTotal === null ? '—' : String(questionTotal), label: '道题目' },
    { value: kpTotal === null ? '—' : String(kpTotal), label: '个知识点' },
    { value: '3', label: '个学段' },
  ]

  return (
    <div>
      {/* Hero — 墨青主视觉 */}
      <section className="hero-ink rounded-3xl">
        <div className="relative z-[1] grid gap-10 px-6 py-10 sm:px-10 sm:py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:items-center lg:gap-12 lg:px-14 lg:py-16">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[12.5px] font-medium tracking-[0.12em] text-white/90">
              <Sparkles className="h-3.5 w-3.5" />
              汇知 · 化学专精
            </span>

            <h1 className="mt-5 font-display text-[2.7rem] leading-[1.1] font-semibold tracking-tight text-white sm:text-[3.4rem]">
              化学学习台
            </h1>

            <p className="mt-3 text-[14px] font-medium tracking-[0.42em] text-white/70">
              学 · 练 · 考 · 问
            </p>

            <p className="mt-6 max-w-[34rem] text-[16px] leading-[1.9] text-white/80">
              面向初高中与大学化学：知识点按教材章节组织，题干带完整解析，
              化学式、方程式与结构式原生排版，读题不必再依赖截图。
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button
                onClick={() => navigate('/learn')}
                className="h-11 gap-2.5 rounded-xl bg-white px-6 text-[15px] font-semibold text-[#0c2a2a] shadow-lg hover:bg-white/90"
              >
                <FlaskConical className="h-4 w-4" />
                进入学习台
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate('/learn?tab=practice')}
                className="h-11 gap-2.5 rounded-xl border-white/30 bg-white/5 px-6 text-[15px] text-white hover:border-white hover:bg-white/10 hover:text-white"
              >
                <PenLine className="h-4 w-4" />
                试做题目
              </Button>
            </div>

            <dl className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-white/15 pt-6">
              {STATS.map(stat => (
                <div key={stat.label}>
                  <dd className="font-mono text-[28px] leading-none font-semibold text-white tabular-nums">
                    {stat.value}
                  </dd>
                  <dt className="mt-2 text-[13px] text-white/65">{stat.label}</dt>
                </div>
              ))}
            </dl>
          </div>

          {/* 右侧：从这里开始 */}
          <aside className="rounded-2xl border border-white/15 bg-white/[0.07] p-5 backdrop-blur-md">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[14px] font-semibold text-white">从这里开始</span>
              <span className="font-mono text-[11px] tracking-wider text-white/55">START</span>
            </div>

            <div className="mt-4 space-y-2">
              {[
                { label: '知识讲解', desc: `${kpTotal ?? 132} 个知识点 · 章节树`, path: '/learn', icon: BookOpen },
                { label: '分节练习', desc: '按知识点抽题，即时判分', path: '/learn?tab=practice', icon: PenLine },
                { label: '专题资料库', desc: '方程式汇总 · 讲义 · 高考训练', path: '/materials', icon: BookMarked },
              ].map(entry => {
                const Icon = entry.icon
                return (
                  <button
                    key={entry.label}
                    type="button"
                    onClick={() => navigate(entry.path)}
                    className="group flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-3 text-left transition-colors hover:border-white/30 hover:bg-white/[0.12]"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/12 text-white">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14.5px] font-medium text-white">{entry.label}</span>
                      <span className="block truncate text-[12.5px] text-white/60">{entry.desc}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-white/45 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
                  </button>
                )
              })}
            </div>

            <div className="mt-4 rounded-xl bg-white px-4 py-3 text-[#14181f]">
              <div className="text-[11.5px] font-medium text-[#5a6270]">原生渲染样张</div>
              <ChemText
                text={'$\\ce{Ba^{2+} + SO4^{2-} -> BaSO4 v}$'}
                inline
                className="mt-1 block overflow-x-auto text-[17px] leading-[1.9]"
              />
            </div>
          </aside>
        </div>
      </section>

      {/* 四段学习路径 */}
      <section className="mt-14">
        <div className="mb-6">
          <h2 className="font-display text-[24px] font-semibold tracking-tight">四步学习路径</h2>
          <p className="mt-1.5 text-[14.5px] leading-[1.7] text-muted-foreground">
            先学懂，再练熟，然后考准，最后问透
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {SEGMENTS.map((segment, index) => {
            const Icon = segment.icon
            const disabled = !segment.path
            return (
              <button
                key={segment.key}
                type="button"
                disabled={disabled}
                onClick={() => segment.path && navigate(segment.path)}
                className={cn(
                  'group flex h-full flex-col rounded-2xl border border-border bg-card p-5 text-left transition-all',
                  disabled
                    ? 'cursor-not-allowed opacity-75'
                    : 'hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[var(--shadow-lg)]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', segment.tint)}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-[11.5px] font-medium',
                      disabled ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-primary-deep'
                    )}
                  >
                    {segment.status}
                  </span>
                </div>

                <div className="mt-4 flex items-baseline gap-2">
                  <span className="font-mono text-[12px] text-muted-foreground">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h3 className="font-heading text-[17.5px] font-semibold text-foreground">{segment.label}</h3>
                </div>

                <p className="mt-2 text-[14px] leading-[1.75] text-muted-foreground">{segment.desc}</p>

                {!disabled && (
                  <span className="mt-4 inline-flex items-center gap-1 text-[13.5px] font-medium text-primary-deep">
                    进入
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </section>

      {/* 学段入口 */}
      <section className="mt-14">
        <div className="mb-6 flex items-center gap-2.5">
          <GraduationCap className="h-5 w-5 text-primary-deep" />
          <h2 className="font-display text-[24px] font-semibold tracking-tight">按学段进入</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {STAGES.map(stage => (
            <button
              key={stage.key}
              type="button"
              onClick={() => navigate(`/learn?stage=${stage.key}`)}
              className="group rounded-2xl border border-border bg-card p-5 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[var(--shadow-lg)]"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Atom className="h-4 w-4 text-primary-deep" />
                  <span className="font-heading text-[17px] font-semibold">{stage.label}</span>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary-deep" />
              </div>
              <ul className="mt-3.5 flex flex-wrap gap-1.5">
                {stage.items.map(item => (
                  <li
                    key={item}
                    className="rounded-full bg-muted px-2.5 py-1 text-[12.5px] text-muted-foreground"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </button>
          ))}
        </div>
      </section>

      {/* 渲染能力 */}
      <section className="mt-14">
        <div className="mb-6 flex items-center gap-2.5">
          <FlaskConical className="h-5 w-5 text-primary-deep" />
          <h2 className="font-display text-[24px] font-semibold tracking-tight">化学原生渲染</h2>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="space-y-4">
              {FORMULA_SAMPLES.map(sample => (
                <div key={sample.label}>
                  <div className="text-[12.5px] font-medium text-muted-foreground">{sample.label}</div>
                  <ChemText
                    text={sample.tex}
                    inline
                    className="mt-1 block overflow-x-auto text-[17.5px] leading-[1.9]"
                  />
                </div>
              ))}
            </div>
            <p className="mt-4 border-t border-border/70 pt-3 text-[13px] leading-[1.7] text-muted-foreground">
              沉淀 ↓、气体 ↑、可逆 ⇌、反应条件与电荷上下标均按化学排版规则输出。
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="grid grid-cols-3 gap-3">
              {STRUCTURE_SAMPLES.map(item => (
                <div key={item.smiles} className="rounded-xl border border-border/70 bg-background p-2.5">
                  <div className="mb-1 text-[12.5px] font-medium text-muted-foreground">{item.name}</div>
                  <SmilesStructure smiles={item.smiles} width={200} height={140} />
                </div>
              ))}
            </div>
            <p className="mt-4 border-t border-border/70 pt-3 text-[13px] leading-[1.7] text-muted-foreground">
              SMILES 是结构式的唯一真源，前端按主题重新绘制，明暗两套配色都不会糊线。
            </p>
          </div>
        </div>
      </section>

      <div className="h-4" />
      <CopyrightSection />
      <ContactSection />
    </div>
  )
}
