import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  BookMarked,
  BookOpen,
  Box,
  ClipboardCheck,
  FlaskConical,
  MessageCircleQuestion,
  PenLine,
} from 'lucide-react'
import { ChemText, MechanismPlayer, SmilesStructure } from '@/components/chemistry'
import { PracticeRunner } from '@/components/learning/PracticeRunner'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  DEFAULT_LEARN_TAB,
  LEARN_TABS,
  isLegacyLearnTab,
  normalizeLearnTab,
  type LearnTabKey,
  type LearnTabMeta,
} from '@/lib/learnTabs'

// 3D 查看器依赖 three.js，按需懒加载，避免拖慢学习台首屏
const MoleculeExplorer = lazy(() => import('@/components/chemistry/MoleculeExplorer'))

// ── 四段结构：知识讲解 / 分节练习 / 模拟考试 / 化学答疑 ──────────
const TAB_ICONS: Record<LearnTabKey, typeof BookOpen> = {
  knowledge: BookOpen,
  practice: PenLine,
  exam: ClipboardCheck,
  qa: MessageCircleQuestion,
}

const STAGE_LABELS: Record<string, string> = {
  junior: '初中',
  senior: '高中',
  college: '大学',
}

const STAGE_FILTERS = [
  { key: 'all', label: '全部' },
  { key: 'junior', label: '初中' },
  { key: 'senior', label: '高中' },
  { key: 'college', label: '大学' },
]

const STAGE_ORDER = ['junior', 'senior', 'college']

/** 未上线两段的能力清单：把「即将上线」说清楚，而不是一句占位 */
const TAB_PLANS: Record<'exam' | 'qa', { title: string; points: string[] }> = {
  exam: {
    title: '「模拟考试」正在开发',
    points: [
      '按学段与知识点自动组卷，可设题量与时限',
      '交卷后判分，并定位到失分知识点',
      '错题自动进错题本，方便二轮复习',
    ],
  },
  qa: {
    title: '「化学答疑」正在开发',
    points: [
      '带着当前题目上下文提问，回答基于题干与选项',
      '先讲思路与易错点，再给结论，而不是只给答案',
      '追问可继续，形成一段可回看的答疑记录',
    ],
  },
}

// ── 数据类型 ────────────────────────────────────────────────
interface KnowledgePoint {
  id: string
  code: string
  stage: string
  textbook?: string
  parentId: string | null
  title: string
  summary?: string
  difficulty?: number
  sortOrder?: number
  questionCount?: number
}

// ── 学习素材：化学符号速查 ────────────────────────────────────
const FORMULA_SAMPLES = [
  { label: '化学式', tex: '$\\ce{H2SO4}$、$\\ce{Fe^3+}$、$\\ce{SO4^2-}$、$\\ce{CH3COOH}$' },
  { label: '沉淀与气体', tex: '$\\ce{Ba^2+ + SO4^2- -> BaSO4 v}$' },
  { label: '气体符号', tex: '$\\ce{CaCO3 + 2H+ -> Ca^2+ + CO2 ^ + H2O}$' },
  { label: '可逆反应', tex: '$\\ce{N2(g) + 3H2(g) <=> 2NH3(g)}\\quad \\Delta H = -92.4\\ \\text{kJ/mol}$' },
  { label: '催化剂条件', tex: '$\\ce{2H2O2 ->[\\ce{MnO2}] 2H2O + O2 ^}$' },
  { label: '电解条件', tex: '$\\ce{2H2O ->[通电] 2H2 ^ + O2 ^}$' },
  { label: '离子方程式', tex: '$\\ce{MnO4- + 5Fe^2+ + 8H+ -> Mn^2+ + 5Fe^3+ + 4H2O}$' },
  { label: '有机反应', tex: '$\\ce{CH3CH2OH + CH3COOH <=> CH3COOCH2CH3 + H2O}$' },
  { label: '分数与电荷', tex: '$c = \\dfrac{n}{V}$，$\\ce{Fe(OH)3(s) <=> Fe^3+ + 3OH-}$' },
]

const MIXED_MARKDOWN = `化学反应的本质是**旧键断裂、新键形成**。以合成氨为例：

1. 反应方程式：$\\ce{N2(g) + 3H2(g) <=> 2NH3(g)}$
2. 平衡常数：$K = \\dfrac{c^2(\\ce{NH3})}{c(\\ce{N2})\\cdot c^3(\\ce{H2})}$
3. 若把 $\\ce{H2O}$ 换成重水 $\\ce{D2O}$，仍遵循同样的计量关系。

> 行内混排也要能正常断行：$\\ce{2Na + 2H2O -> 2NaOH + H2 ^}$，现象是「浮、熔、游、响、红」。`

const STRUCTURE_SAMPLES = [
  { name: '乙醇', smiles: 'CCO' },
  { name: '乙酸', smiles: 'CC(=O)O' },
  { name: '苯', smiles: 'c1ccccc1' },
  { name: '乙酸乙酯', smiles: 'CCOC(C)=O' },
  { name: '乳酸（手性）', smiles: 'CC(O)C(=O)O' },
  { name: '阿司匹林', smiles: 'CC(=O)Oc1ccccc1C(=O)O' },
  { name: '葡萄糖', smiles: 'OC[C@H]1OC(O)[C@H](O)[C@@H](O)[C@@H]1O' },
  { name: '咖啡因', smiles: 'CN1C=NC2=C1C(=O)N(C(=O)N2C)C' },
]

function SectionHeading({
  step,
  title,
  desc,
  action,
}: {
  step: string
  title: string
  desc?: string
  action?: ReactNode
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-[11.5px] font-semibold text-primary-deep">
          {step}
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-[21px] leading-[1.4] font-semibold tracking-tight">{title}</h2>
          {desc && <p className="mt-1.5 max-w-[64ch] text-[13.5px] leading-[1.7] text-muted-foreground">{desc}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}

function ComingSoon({ segment }: { segment: LearnTabMeta }) {
  const Icon = TAB_ICONS[segment.key]
  const plan = segment.key === 'exam' || segment.key === 'qa' ? TAB_PLANS[segment.key] : null

  return (
    <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
      <div className="flex items-start gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-deep">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 className="font-heading text-[21px] leading-[1.4] font-semibold">
            {plan?.title ?? `「${segment.label}」即将上线`}
          </h2>
          <p className="mt-2 max-w-[60ch] text-[15px] leading-[1.8] text-muted-foreground">
            {segment.desc}。这一段的交互还在开发中，当前可以先在「知识讲解」与「分节练习」里熟悉知识体系与种子题库。
          </p>
          {plan && (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {plan.points.map(point => (
                <li key={point} className="flex items-start gap-2 text-[14px] leading-[1.7] text-muted-foreground">
                  <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-primary/60" />
                  {point}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

export function LearnPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const rawTab = searchParams.get('tab')
  const tab = normalizeLearnTab(rawTab)
  const rawStage = searchParams.get('stage') ?? 'all'
  const stage = STAGE_FILTERS.some(f => f.key === rawStage) ? rawStage : 'all'
  const kp = searchParams.get('kp') ?? ''

  const [kps, setKps] = useState<KnowledgePoint[]>([])
  const [loadingKps, setLoadingKps] = useState(true)
  const [kpError, setKpError] = useState('')
  const [viewerRequest, setViewerRequest] = useState({ query: '乙醇', nonce: 0 })
  const viewerRef = useRef<HTMLElement>(null)

  const openIn3D = useCallback((query: string) => {
    setViewerRequest({ query, nonce: Date.now() })
    viewerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  const updateQuery = useCallback(
    (patch: Record<string, string | null>) => {
      setSearchParams(
        prev => {
          const next = new URLSearchParams(prev)
          for (const [key, value] of Object.entries(patch)) {
            const isDefault =
              value === null ||
              value === '' ||
              (key === 'tab' && value === DEFAULT_LEARN_TAB) ||
              (key === 'stage' && value === 'all')
            if (isDefault) next.delete(key)
            else next.set(key, value)
          }
          return next
        },
        { replace: true }
      )
    },
    [setSearchParams]
  )

  // 旧深链（?tab=learn / ask）自动改写到新取值，浏览器地址栏也保持一致
  useEffect(() => {
    if (isLegacyLearnTab(rawTab)) updateQuery({ tab })
  }, [rawTab, tab, updateQuery])

  useEffect(() => {
    const controller = new AbortController()
    const query = stage === 'all' ? '' : `?stage=${stage}`
    fetch(`/api/questions/kps${query}`, { signal: controller.signal })
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then((data: { items: KnowledgePoint[] }) => {
        setKps(data.items ?? [])
        setKpError('')
      })
      .catch(err => {
        if (controller.signal.aborted) return
        console.error('[learn] 知识点加载失败:', err)
        setKpError('知识点加载失败：请确认后端已启动，且已执行 039 / 040 迁移')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingKps(false)
      })
    return () => controller.abort()
  }, [stage])

  const kpGroups = useMemo(() => {
    return STAGE_ORDER.map(stageKey => ({
      stage: stageKey,
      chapters: kps
        .filter(item => item.stage === stageKey && !item.parentId)
        .map(chapter => ({
          chapter,
          leaves: kps.filter(item => item.parentId === chapter.id),
        })),
    })).filter(group => group.chapters.length > 0)
  }, [kps])

  const activeKp = useMemo(() => kps.find(item => item.code === kp) ?? null, [kps, kp])

  /** 有配套题的知识点：作为分节练习的快捷选题条，避免盲点空白知识点 */
  const availableKps = useMemo(
    () =>
      kps
        .filter(item => (item.questionCount ?? 0) > 0 && (stage === 'all' || item.stage === stage))
        .sort((a, b) => (b.questionCount ?? 0) - (a.questionCount ?? 0)),
    [kps, stage]
  )

  return (
    <div className="space-y-8">
      <header className="pt-1">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-[12.5px] font-medium tracking-[0.1em] text-primary-deep">
              <FlaskConical className="h-3.5 w-3.5" />
              汇知 · 化学专精
            </span>
            <h1 className="mt-4 font-display text-[32px] leading-[1.15] font-semibold tracking-tight sm:text-[38px]">
              化学学习台
            </h1>
            <p className="mt-3 max-w-[58ch] text-[15.5px] leading-[1.85] text-muted-foreground">
              读知识、按节练题、用整卷检验，再带着题目追问——四段都在同一处完成，
              化学式与方程式按真实排版呈现。
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => navigate('/materials')}>
              <BookMarked className="h-3.5 w-3.5" />
              专题资料
            </Button>
            <span className="hidden text-[13px] text-muted-foreground sm:inline">学段</span>
            <div
              role="group"
              aria-label="选择学段"
              className="inline-flex rounded-xl border border-border bg-muted/70 p-0.5"
            >
              {STAGE_FILTERS.map(filter => (
                <button
                  key={filter.key}
                  type="button"
                  aria-pressed={stage === filter.key}
                  onClick={() => updateQuery({ stage: filter.key })}
                  className={cn(
                    'h-8 rounded-[10px] px-3 text-[13.5px] transition-colors',
                    stage === filter.key
                      ? 'bg-card font-medium text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* 四段导航：吸顶胶囊，切页签不用回到顶部 */}
      <div className="sticky top-14 z-30 -mx-4 border-b border-border bg-background/92 px-4 py-2 backdrop-blur lg:-mx-6 lg:px-6">
        <nav className="flex gap-1.5 overflow-x-auto" aria-label="学习台四段">
          {LEARN_TABS.map(segment => {
            const Icon = TAB_ICONS[segment.key]
            const active = tab === segment.key
            return (
              <button
                key={segment.key}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => updateQuery({ tab: segment.key })}
                className={cn(
                  'flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-[14.5px] transition-colors',
                  active
                    ? 'bg-primary text-primary-foreground font-medium shadow-sm'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                )}
              >
                <Icon className="hidden h-4 w-4 sm:block" />
                {segment.label}
                {segment.soon && (
                  <span
                    className={cn(
                      'hidden rounded px-1 py-px text-[10.5px] font-normal sm:inline',
                      active ? 'bg-white/20 text-primary-foreground' : 'bg-muted text-muted-foreground'
                    )}
                  >
                    即将上线
                  </span>
                )}
              </button>
            )
          })}
        </nav>
      </div>

      {/* 知识讲解 */}
      {tab === 'knowledge' && (
        <div className="space-y-12">
          <section>
            <SectionHeading
              step="01"
              title="知识体系"
              desc={
                loadingKps
                  ? '正在加载知识点…'
                  : `共 ${kps.length} 个知识点 · 其中 ${kps.filter(i => (i.questionCount ?? 0) > 0).length} 个已有配套题，点叶子节点即可练习`
              }
            />

            {loadingKps && (
              <div className="grid gap-3 sm:grid-cols-2">
                {[0, 1, 2, 3].map(i => (
                  <div key={i} className="h-32 animate-pulse rounded-xl border border-border/70 bg-muted/30" />
                ))}
              </div>
            )}

            {!loadingKps && kpError && (
              <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/[0.04] p-5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                <div className="min-w-0">
                  <p className="text-[14.5px] leading-[1.7] text-foreground">{kpError}</p>
                  <p className="mt-1 text-[13px] leading-[1.7] text-muted-foreground">
                    后端未启动时知识点区会留空，其余符号与结构式内容不受影响。
                  </p>
                </div>
              </div>
            )}

            {!loadingKps && !kpError && kpGroups.length === 0 && (
              <div className="rounded-xl border border-dashed border-border p-10 text-center text-[14px] leading-[1.7] text-muted-foreground">
                该学段暂无知识点
              </div>
            )}

            {!loadingKps &&
              !kpError &&
              kpGroups.map(group => (
                <div key={group.stage} className="mb-7 last:mb-0">
                  <div className="mb-3 flex items-center gap-3">
                    <span className="text-[13px] font-medium text-foreground">
                      {STAGE_LABELS[group.stage] ?? group.stage}
                    </span>
                    <span className="font-mono text-[12px] text-muted-foreground">
                      {group.chapters.length} 章
                    </span>
                    <span className="h-px flex-1 bg-border" />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {group.chapters.map(({ chapter, leaves }) => (
                      <div key={chapter.id} className="rounded-xl border border-border bg-card p-5">
                        <div className="flex items-baseline justify-between gap-3">
                          <h3 className="font-heading text-[16.5px] font-semibold">{chapter.title}</h3>
                          <span className="shrink-0 font-mono text-[11.5px] text-muted-foreground">
                            {chapter.code}
                          </span>
                        </div>
                        {chapter.summary && (
                          <p className="mt-1.5 text-[13.5px] leading-[1.75] text-muted-foreground">
                            {chapter.summary}
                          </p>
                        )}
                        <div className="mt-3.5 flex flex-wrap gap-1.5">
                          {leaves.length === 0 && (
                            <span className="text-[13px] text-muted-foreground">暂无子知识点</span>
                          )}
                          {leaves.map(leaf => {
                            const count = leaf.questionCount ?? 0
                            return (
                              <button
                                key={leaf.id}
                                type="button"
                                onClick={() =>
                                  count > 0
                                    ? updateQuery({ tab: 'practice', kp: leaf.code })
                                    : updateQuery({ tab: 'practice', kp: null, stage: leaf.stage })
                                }
                                className={cn(
                                  'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[13px] leading-[1.4] transition-colors',
                                  kp === leaf.code
                                    ? 'border-primary/50 bg-primary/10 text-primary-deep'
                                    : count > 0
                                      ? 'border-border text-foreground hover:border-primary/40 hover:text-primary-deep'
                                      : 'border-border/70 text-muted-foreground/70 hover:border-primary/40 hover:text-foreground'
                                )}
                                title={
                                  count > 0
                                    ? `${leaf.summary || leaf.title} · 已有 ${count} 道配套题`
                                    : `${leaf.summary || leaf.title} · 暂无配套题，点击练习${STAGE_LABELS[leaf.stage] ?? ''}全部题`
                                }
                              >
                                {leaf.title}
                                {count > 0 && (
                                  <span className="rounded bg-primary/[0.09] px-1.5 py-px font-mono text-[11px] text-primary-deep">
                                    {count}
                                  </span>
                                )}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
          </section>

          <section>
            <SectionHeading
              step="02"
              title="符号与方程式速查"
              desc="化学式、离子式、沉淀 ↓、气体 ↑、可逆 ⇌、条件标注与 Markdown 混排"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              {FORMULA_SAMPLES.map(sample => (
                <div key={sample.label} className="min-w-0 rounded-xl border border-border bg-card p-4">
                  <div className="text-[13px] text-muted-foreground">{sample.label}</div>
                  <ChemText
                    text={sample.tex}
                    inline
                    className="mt-1.5 block overflow-x-auto text-[18px] leading-[1.9]"
                  />
                </div>
              ))}
            </div>

            <div className="mt-3 rounded-xl border border-border bg-card p-5 sm:p-6">
              <div className="mb-2 text-[13px] text-muted-foreground">Markdown 与化学公式混排</div>
              <ChemText text={MIXED_MARKDOWN} className="chem-reading max-w-[68ch]" />
            </div>
          </section>

          <section>
            <SectionHeading step="03" title="结构式速查" desc="SMILES 为真源，结构式由前端渲染；右上角「3D」可跳到下方球棍模型" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {STRUCTURE_SAMPLES.map(item => (
                <div key={item.smiles} className="rounded-xl border border-border bg-card p-3">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="truncate text-[13px] font-medium">{item.name}</span>
                    <button
                      type="button"
                      onClick={() => openIn3D(item.smiles)}
                      className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-border px-1.5 text-[11.5px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary-deep"
                    >
                      <Box className="h-3 w-3" />
                      3D
                    </button>
                  </div>
                  <SmilesStructure smiles={item.smiles} height={150} caption={item.smiles} />
                </div>
              ))}
            </div>
          </section>

          {/* 04 · 机理交互图谱 */}
          <section>
            <SectionHeading
              step="04"
              title="机理交互图谱"
              desc="按步骤拆解反应：点弯箭头看电子流向与轨道作用，点结构框看中间体说明并直接联动下方 3D 模型。"
            />
            <MechanismPlayer onOpen3D={openIn3D} />
          </section>

          {/* 05 · 三维分子查看器 */}
          <section ref={viewerRef} className="scroll-mt-32">
            <SectionHeading
              step="05"
              title="三维分子查看器"
              desc="球棍模型按真实键长键角绘制；乙烷扭转与环己烷环翻转可拖动滑块，并对照右侧能量曲线。"
            />
            <Suspense
              fallback={<div className="h-[420px] animate-pulse rounded-xl border border-border/70 bg-muted/30" />}
            >
              <MoleculeExplorer request={viewerRequest} />
            </Suspense>
          </section>
        </div>
      )}

      {/* 练 */}
      {tab === 'practice' && (
        <section>
          <SectionHeading
            step="练"
            title="分节练习"
            desc="一组 10 题：单选与判断点选即判、多选选好后提交，填空与计算按 Enter 提交；每题给对错、正确答案与解析，整组结束出成绩与知识点统计。"
          />

          <div className="mx-auto mb-4 max-w-[46rem] space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-medium text-muted-foreground">按知识点选题</span>
              <button
                type="button"
                onClick={() => updateQuery({ kp: null })}
                className={cn(
                  'rounded-full border px-2.5 py-1 text-[12.5px] transition-colors',
                  !kp
                    ? 'border-primary/50 bg-primary/10 text-primary-deep'
                    : 'border-border text-muted-foreground hover:border-primary/40 hover:text-foreground'
                )}
              >
                全部题目
              </button>
              {availableKps.map(item => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => updateQuery({ kp: item.code })}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[12.5px] transition-colors',
                    kp === item.code
                      ? 'border-primary/50 bg-primary/10 text-primary-deep'
                      : 'border-border text-muted-foreground hover:border-primary/40 hover:text-foreground'
                  )}
                  title={`${item.title} · ${item.questionCount} 道题`}
                >
                  {item.title}
                  <span className="font-mono text-[11px] opacity-70">{item.questionCount}</span>
                </button>
              ))}
            </div>

            {activeKp && (activeKp.questionCount ?? 0) === 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 px-3 py-2 text-[12.5px] text-muted-foreground">
                <span>「{activeKp.title}」暂未收录配套题，已为你展示本学段题目。</span>
                <button
                  type="button"
                  onClick={() => updateQuery({ kp: null, stage: activeKp.stage })}
                  className="font-medium text-primary-deep hover:underline"
                >
                  清除筛选，练习{STAGE_LABELS[activeKp.stage] ?? ''}全部题
                </button>
              </div>
            )}
          </div>

          <PracticeRunner
            stage={activeKp && (activeKp.questionCount ?? 0) === 0 ? activeKp.stage : stage}
            kpCode={activeKp && (activeKp.questionCount ?? 0) === 0 ? '' : kp}
          />
        </section>
      )}

      {/* 模拟考试 / 化学答疑 */}
      {(tab === 'exam' || tab === 'qa') && (
        <div className="space-y-4">
          <ComingSoon segment={LEARN_TABS.find(s => s.key === tab)!} />
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => updateQuery({ tab: 'knowledge' })}>
              <BookOpen className="h-3.5 w-3.5" />
              先去「知识讲解」
            </Button>
            <Button variant="ghost" onClick={() => updateQuery({ tab: 'practice' })}>
              <PenLine className="h-3.5 w-3.5" />
              先去「分节练习」
            </Button>
            <Button variant="ghost" onClick={() => navigate('/')}>
              返回首页
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
