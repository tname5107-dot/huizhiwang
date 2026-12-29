import { useEffect, useState } from 'react'
import { Atom, ChevronLeft, ChevronRight, Pause, Play, Sparkles, Zap } from 'lucide-react'
import { ChemText } from './ChemText'
import { ChemDrawSn2Layer } from './ChemDrawSn2'
import { cn } from '@/lib/utils'

// ── 数据契约：以后后台标注器产出同样的 JSON，前端组件不用改 ──────────
interface ArrowSpec {
  id: string
  label: string
  from: string
  to: string
  description: string
  orbital?: string
  /** 弯箭头路径（viewBox 0 0 720 300） */
  path: string
  /** 箭头说明文字位置 */
  labelPos: { x: number; y: number }
}

interface SpeciesSpec {
  id: string
  name: string
  formula: string
  /** 本地 3D 分子库的 SMILES；没有则不提供 3D 跳转 */
  smiles?: string
  note: string
  role: 'nucleophile' | 'substrate' | 'transition' | 'product'
  /** 点击热区（viewBox 坐标） */
  hit: { x: number; y: number; w: number; h: number }
}

interface StepSpec {
  id: string
  title: string
  badge: string
  /** 相对于反应物的能量，kJ/mol（教学示意值） */
  energy: number
  narration: string
  arrows: ArrowSpec[]
  species: SpeciesSpec[]
  orbital: { homo: string; lumo: string; note: string }
}

interface MechanismModule {
  title: string
  subtitle: string
  equation: string
  rateLaw: string
  energyNote: string
  steps: StepSpec[]
}

const SN2_MODULE: MechanismModule = {
  title: '双分子亲核取代 · SN2 机理',
  subtitle: '溴乙烷与氢氧根的水解：一步协同，背面进攻，构型反转',
  equation: '$\\ce{HO- + CH3CH2Br -> CH3CH2OH + Br-}$',
  rateLaw: '$v = k[\\ce{CH3CH2Br}][\\ce{HO-}]$',
  energyNote: '能量为教学示意值：一步协同只有单个过渡态，没有可分离的中间体；过渡态能量最高，产物放热。',
  steps: [
    {
      id: 'approach',
      title: '背面进攻',
      badge: '反应物',
      energy: 0,
      narration:
        '$\\ce{HO-}$ 从 $\\ce{C-Br}$ 键的**正背面**（180°）接近中心碳。为什么不从正面来？正面被离去基团 $\\ce{Br}$ 挡住，且 $\\ce{C-Br}$ 的 $\\sigma^*$ 反键轨道在背面一侧有最大瓣，只有背面进攻才能与氧的孤对电子有效重叠。',
      arrows: [
        {
          id: 'a1',
          label: '① 亲核进攻',
          from: 'O 孤对电子',
          to: '中心 C',
          description:
            '氧原子上的孤对电子（HOMO）沿 $\\ce{C-Br}$ 键轴背面注入中心碳的 $\\sigma^*_{\\ce{C-Br}}$ 反键轨道（LUMO），开始形成新的 $\\ce{O-C}$ 键。',
          orbital: '$\\ce{n(O)} \\to \\sigma^*_{\\ce{C-Br}}$',
          path: 'M 158 122 Q 300 92 424 144',
          labelPos: { x: 240, y: 62 },
        },
        {
          id: 'a2',
          label: '② 离去基团断键',
          from: 'C–Br 键合电子对',
          to: 'Br 原子',
          description:
            '同一时刻，$\\ce{C-Br}$ 键的成键电子对完全转移给溴，溴带着电子对以 $\\ce{Br-}$ 离去。两步成键与断键**同步发生**，不存在碳正离子中间体。',
          orbital: '$\\sigma_{\\ce{C-Br}} \\to \\ce{n(Br)}$',
          path: 'M 450 148 Q 492 96 486 126',
          labelPos: { x: 534, y: 86 },
        },
      ],
      species: [
        {
          id: 'ho',
          name: '氢氧根（亲核试剂）',
          formula: '$\\ce{HO-}$',
          note: '氧上带三对孤对电子与负电荷，是富电子的亲核中心；进攻时提供电子对，本身被氧化数不变。',
          role: 'nucleophile',
          hit: { x: 92, y: 100, w: 90, h: 70 },
        },
        {
          id: 'bromoethane',
          name: '溴乙烷（底物）',
          formula: '$\\ce{CH3CH2Br}$',
          smiles: 'CCBr',
          note: '中心碳为 sp³ 杂化，溴电负性大、极化性强，使中心碳带部分正电荷 $\\delta+$，同时 $\\ce{C-Br}$ 是较好的离去基团。',
          role: 'substrate',
          hit: { x: 370, y: 88, w: 170, h: 100 },
        },
      ],
      orbital: {
        homo: '亲核试剂 $\\ce{HO-}$ 的孤对电子 n(O)',
        lumo: '底物 $\\ce{C-Br}$ 的 $\\sigma^*$ 反键轨道',
        note: '只有从 $\\ce{C-Br}$ 背面重叠，轨道相位才匹配；正面是成键轨道的节面，无法有效成键。',
      },
    },
    {
      id: 'ts',
      title: '协同过渡态',
      badge: '过渡态 ‡',
      energy: 92,
      narration:
        '$\\ce{O-C}$ 键与 $\\ce{C-Br}$ 键**同时处于半成半断**状态，中心碳近似 sp²，三个取代基共平面，新进入的 $\\ce{O}$ 与离去的 $\\ce{Br}$ 分居平面两侧，呈三角双锥构型。负电荷由 $\\ce{O}$ 与 $\\ce{Br}$ 共同分散（$\\delta-$）。过渡态寿命极短，不能分离，因此图上只能以虚线示意。',
      arrows: [
        {
          id: 't1',
          label: '键正在形成 / 断裂',
          from: '部分形成的 O···C',
          to: '部分断裂的 C···Br',
          description:
            '虚线表示部分键：左侧 $\\ce{O\\cdots C}$ 键级介于 0 与 1 之间，右侧 $\\ce{C\\cdots Br}$ 键级同样介于 0 与 1 之间。两条变化必须同步，这就是「协同」的含义。',
          orbital: '三中心四电子 $\\ce{O\\cdots C\\cdots Br}$ 超价相互作用',
          path: 'M 244 56 Q 360 20 476 56',
          labelPos: { x: 360, y: 30 },
        },
      ],
      species: [
        {
          id: 'ts-complex',
          name: 'SN2 过渡态（示意）',
          formula: '$\\ce{[HO\\cdots CH(CH3)\\cdots Br]-^{\\ddagger}}$',
          note: '注意：这是能量最高点，不是中间体。中心碳上的三个取代基（H、H、CH₃）近似共平面，O 与 Br 在轴向两端，夹角约 180°。',
          role: 'transition',
          hit: { x: 170, y: 86, w: 380, h: 130 },
        },
      ],
      orbital: {
        homo: '正在形成的 $\\ce{n(O)}$ 与 $\\sigma_{\\ce{C-Br}}$ 组合',
        lumo: '正在被填充的 $\\sigma^*_{\\ce{C-Br}}$',
        note: '成键与反键轨道在此处发生最大混合；若中心碳周围位阻过大（如叔卤代烃），背面难以接近，SN2 速率骤降。',
      },
    },
    {
      id: 'products',
      title: '产物与构型反转',
      badge: '产物',
      energy: -75,
      narration:
        '$\\ce{Br-}$ 完全离去，$\\ce{O-C}$ 键正式形成，得到乙醇与溴离子。若中心碳原本是手性碳，三个取代基会像**伞被风吹翻**一样整体翻转（Walden 反转）——这不是随机消旋，而是背面进攻的必然立体化学结果。',
      arrows: [
        {
          id: 'p1',
          label: '构型反转（Walden inversion）',
          from: '原 C–Br 方向',
          to: '新 O–C 方向',
          description:
            '新键建立在旧键的正对面，中心碳的构型 100% 反转。SN1 经过平面碳正离子，才会得到外消旋产物；「反转 vs 消旋」正是区分两种机理的关键证据。',
          orbital: '新 $\\sigma_{\\ce{C-O}}$ 键形成，$\\sigma^*_{\\ce{C-Br}}$ 已被填满并解离',
          path: 'M 470 92 Q 386 42 300 92',
          labelPos: { x: 386, y: 62 },
        },
      ],
      species: [
        {
          id: 'ethanol',
          name: '乙醇（产物）',
          formula: '$\\ce{CH3CH2OH}$',
          smiles: 'CCO',
          note: '新生成的 $\\ce{C-O}$ σ 键取代了原来的 $\\ce{C-Br}$ 键；若起始底物为手性分子，此处构型已完全反转。',
          role: 'product',
          hit: { x: 180, y: 100, w: 220, h: 100 },
        },
        {
          id: 'br',
          name: '溴离子（离去基团）',
          formula: '$\\ce{Br-}$',
          note: '带走了 $\\ce{C-Br}$ 键的一对成键电子，成为稳定的卤离子；碱性条件下它不会回头进攻。',
          role: 'product',
          hit: { x: 500, y: 108, w: 90, h: 70 },
        },
      ],
      orbital: {
        homo: '产物乙醇的 $\\ce{C-O}$ 成键轨道',
        lumo: '离去溴离子的空轨道',
        note: '整体放热：形成的 $\\ce{C-O}$ 键键能大于断裂的 $\\ce{C-Br}$ 键，但反应仍须先翻越约 92 kJ/mol 的能垒。',
      },
    },
  ],
}

const ENERGY_CURVE = 'M 60 118 C 150 118 200 118 250 105 C 300 92 320 34 360 30 C 400 26 428 112 490 134 C 540 150 600 154 660 156'
const ENERGY_POINTS = [
  { x: 60, y: 118, label: '反应物', value: 0, step: 0 },
  { x: 360, y: 30, label: '过渡态 ‡', value: 92, step: 1 },
  { x: 660, y: 156, label: '产物', value: -75, step: 2 },
]

function MechanismDiagram({
  step,
  activeArrowId,
  activeSpeciesId,
  onSelectArrow,
  onSelectSpecies,
}: {
  step: StepSpec
  activeArrowId: string | null
  activeSpeciesId: string | null
  onSelectArrow: (id: string) => void
  onSelectSpecies: (id: string) => void
}) {
  return (
    <svg viewBox="0 0 720 300" className="w-full select-none" role="img" aria-label={`${step.title} 机理示意图`}>
      <defs>
        <marker id="mech-arrowhead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--primary)" />
        </marker>
        <marker id="mech-arrowhead-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--muted-foreground)" />
        </marker>
      </defs>

      {/* 画布网格，给结构式一个「实验记录纸」的底 */}
      <g opacity="0.35" stroke="var(--border)" strokeWidth="1">
        {[60, 120, 180, 240].map(y => (
          <line key={y} x1="0" y1={y} x2="720" y2={y} />
        ))}
        {[120, 240, 360, 480, 600].map(x => (
          <line key={x} x1={x} y1="0" x2={x} y2="300" />
        ))}
      </g>

      {/* 分步结构式：坐标由 ChemDraw 26 ChemScript 从 SMILES 生成，弯箭头由 React 叠加 */}
      <ChemDrawSn2Layer stepId={step.id} />

      {/* 物种点击热区（置于箭头下层，避免遮挡弯箭头） */}
      {step.species.map(species => {
        const active = activeSpeciesId === species.id
        return (
          <rect
            key={species.id}
            x={species.hit.x}
            y={species.hit.y}
            width={species.hit.w}
            height={species.hit.h}
            rx="12"
            fill={active ? 'rgba(37,99,235,0.07)' : 'transparent'}
            stroke={active ? 'var(--primary)' : 'transparent'}
            strokeWidth="1.5"
            strokeDasharray={active ? undefined : '4 4'}
            className="cursor-pointer transition-all hover:fill-[rgba(37,99,235,0.05)]"
            role="button"
            tabIndex={0}
            aria-label={`查看 ${species.name}`}
            onClick={() => onSelectSpecies(species.id)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onSelectSpecies(species.id)
              }
            }}
          />
        )
      })}

      {/* 可点击的弯箭头（在上层，优先响应点击） */}
      {step.arrows.map(arrow => {
        const active = activeArrowId === arrow.id
        return (
          <g
            key={arrow.id}
            role="button"
            tabIndex={0}
            aria-label={`查看 ${arrow.label}`}
            onClick={() => onSelectArrow(arrow.id)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onSelectArrow(arrow.id)
              }
            }}
            className="cursor-pointer outline-none"
          >
            <path d={arrow.path} fill="none" stroke="transparent" strokeWidth="16" />
            <rect
              x={arrow.labelPos.x - 68}
              y={arrow.labelPos.y - 16}
              width="136"
              height="24"
              fill="transparent"
            />
            <path
              d={arrow.path}
              fill="none"
              stroke={active ? 'var(--primary)' : 'var(--muted-foreground)'}
              strokeWidth={active ? 3 : 2}
              strokeDasharray={active ? undefined : '4 3'}
              markerEnd={active ? 'url(#mech-arrowhead)' : 'url(#mech-arrowhead-muted)'}
              className="transition-all"
            />
            <text
              x={arrow.labelPos.x}
              y={arrow.labelPos.y}
              textAnchor="middle"
              fontSize="11.5"
              fontWeight="600"
              fill={active ? 'var(--primary-deep)' : 'var(--muted-foreground)'}
            >
              {arrow.label}
            </text>
          </g>
        )
      })}

      <text x="16" y="286" fontSize="11" fill="var(--muted-foreground)">
        点击虚线弯箭头看电子流向 · 点击结构框看物种说明并跳转 3D
      </text>
    </svg>
  )
}

function EnergyCurve({ currentStep, onSelectStep }: { currentStep: number; onSelectStep: (i: number) => void }) {
  return (
    <svg viewBox="0 0 720 222" className="w-full select-none" role="img" aria-label="SN2 反应能量曲线">
      <line x1="34" y1="176" x2="690" y2="176" stroke="var(--border)" strokeWidth="1.2" />
      <text x="690" y="212" textAnchor="end" fontSize="11" fill="var(--muted-foreground)">反应进程 →</text>
      <text x="14" y="26" fontSize="11" fill="var(--muted-foreground)">相对能量</text>

      {/* 能垒标记 */}
      <line x1="360" y1="30" x2="360" y2="118" stroke="var(--primary)" strokeWidth="1" strokeDasharray="3 4" />
      <text x="450" y="74" fontSize="11.5" fontWeight="600" fill="var(--primary-deep)">ΔG‡ ≈ +92 kJ/mol</text>
      <text x="450" y="90" fontSize="10.5" fill="var(--muted-foreground)">单步协同，无中间体</text>

      <path d={ENERGY_CURVE} fill="none" stroke="var(--primary)" strokeWidth="2.6" strokeLinecap="round" />
      <path d={`${ENERGY_CURVE} L 660 176 L 60 176 Z`} fill="var(--primary)" opacity="0.06" />

      {ENERGY_POINTS.map(point => {
        const active = point.step === currentStep
        return (
          <g
            key={point.step}
            role="button"
            tabIndex={0}
            className="cursor-pointer outline-none"
            onClick={() => onSelectStep(point.step)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onSelectStep(point.step)
              }
            }}
          >
            <circle cx={point.x} cy={point.y} r={active ? 8 : 5.5} fill="var(--card)" stroke="var(--primary)" strokeWidth={active ? 3 : 2} />
            <text x={point.x} y={point.y - 16} textAnchor="middle" fontSize="12" fontWeight={active ? '700' : '500'} fill={active ? 'var(--primary-deep)' : 'var(--foreground)'}>
              {point.label}
            </text>
            <text x={point.x} y={point.y + 26} textAnchor="middle" fontSize="11" fill="var(--muted-foreground)">
              {point.value > 0 ? `+${point.value}` : point.value} kJ/mol
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export interface MechanismPlayerProps {
  /** 点击「在 3D 中查看」时，由父页面把 SMILES 传给三维分子查看器 */
  onOpen3D: (smiles: string) => void
}

export function MechanismPlayer({ onOpen3D }: MechanismPlayerProps) {
  const [stepIndex, setStepIndex] = useState(0)
  const [activeArrowId, setActiveArrowId] = useState<string | null>(SN2_MODULE.steps[0].arrows[0].id)
  const [activeSpeciesId, setActiveSpeciesId] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)

  const step = SN2_MODULE.steps[stepIndex]
  const activeArrow = step.arrows.find(a => a.id === activeArrowId) ?? step.arrows[0] ?? null
  const activeSpecies = step.species.find(s => s.id === activeSpeciesId) ?? null

  useEffect(() => {
    setActiveArrowId(step.arrows[0]?.id ?? null)
    setActiveSpeciesId(null)
  }, [stepIndex, step.arrows])

  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => {
      setStepIndex(prev => (prev + 1) % SN2_MODULE.steps.length)
    }, 3200)
    return () => window.clearInterval(timer)
  }, [playing])

  const selectStep = (i: number) => {
    setPlaying(false)
    setStepIndex(i)
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      {/* 模块抬头 */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11.5px] font-medium text-primary-deep">
              <Sparkles className="h-3 w-3" />
              机理图谱 · 样板
            </span>
            <span className="text-[12px] text-muted-foreground">ChemDraw 26 生成结构式 + 弯箭头交互标注</span>
          </div>
          <h3 className="mt-2 font-heading text-[19px] font-semibold">{SN2_MODULE.title}</h3>
          <p className="mt-1 text-[13.5px] text-muted-foreground">{SN2_MODULE.subtitle}</p>
        </div>
        <div className="flex flex-col items-start gap-1 rounded-xl border border-border bg-muted/40 px-3.5 py-2 sm:items-end">
          <ChemText text={SN2_MODULE.equation} inline className="text-[15px]" />
          <ChemText text={SN2_MODULE.rateLaw} inline className="text-[12.5px] text-muted-foreground" />
        </div>
      </div>

      {/* 步骤条 + 播放 */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/30 px-5 py-3 sm:px-6">
        {SN2_MODULE.steps.map((item, i) => (
          <button
            key={item.id}
            type="button"
            onClick={() => selectStep(i)}
            className={cn(
              'inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-[13px] transition-colors',
              i === stepIndex
                ? 'border-primary bg-card font-semibold text-primary-deep shadow-sm'
                : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'
            )}
          >
            <span className="font-mono text-[11px] opacity-70">0{i + 1}</span>
            {item.title}
            <span className="font-mono text-[11px] opacity-70">
              {item.energy > 0 ? `+${item.energy}` : item.energy}
            </span>
          </button>
        ))}
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            aria-label="上一步"
            disabled={stepIndex === 0}
            onClick={() => selectStep(Math.max(0, stepIndex - 1))}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying(prev => !prev)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-[12.5px] font-medium text-foreground transition-colors hover:border-primary/50"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? '暂停' : '自动播放'}
          </button>
          <button
            type="button"
            aria-label="下一步"
            disabled={stepIndex === SN2_MODULE.steps.length - 1}
            onClick={() => selectStep(Math.min(SN2_MODULE.steps.length - 1, stepIndex + 1))}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 画布 + 说明 */}
      <div className="grid gap-0 lg:grid-cols-[1.45fr_1fr]">
        <div className="space-y-3 border-b border-border p-3 sm:p-4 lg:border-r lg:border-b-0">
          <MechanismDiagram
            step={step}
            activeArrowId={activeArrowId}
            activeSpeciesId={activeSpeciesId}
            onSelectArrow={id => {
              setActiveArrowId(id)
              setActiveSpeciesId(null)
            }}
            onSelectSpecies={id => {
              setActiveSpeciesId(id)
              setActiveArrowId(null)
            }}
          />

          {/* 轨道作用与结构图放在一起，左右两栏高度更均衡 */}
          <div className="rounded-xl border border-border bg-muted/25 p-3.5">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
              <Atom className="h-3.5 w-3.5 text-primary-deep" />
              轨道相互作用
            </div>
            <div className="mt-2 space-y-1 text-[12.5px] leading-[1.7] text-muted-foreground">
              <div>HOMO · <ChemText text={step.orbital.homo} inline /></div>
              <div>LUMO · <ChemText text={step.orbital.lumo} inline /></div>
            </div>
            <ChemText
              text={step.orbital.note}
              className="chem-reading mt-2 border-t border-border pt-2 text-[12.5px] leading-[1.7] text-muted-foreground"
            />
          </div>
        </div>

        <div className="space-y-4 p-5 sm:p-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11.5px] text-primary-deep">0{stepIndex + 1} / 0{SN2_MODULE.steps.length}</span>
              <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{step.badge}</span>
            </div>
            <h4 className="mt-1.5 font-heading text-[17px] font-semibold">{step.title}</h4>
            <ChemText text={step.narration} className="chem-reading mt-2 text-[13.5px] leading-[1.8]" />
          </div>

          {/* 电子流向 */}
          {activeArrow && (
            <div className="rounded-xl border border-primary/25 bg-primary/[0.04] p-3.5">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-primary-deep">
                <Zap className="h-3.5 w-3.5" />
                {activeArrow.label} · {activeArrow.from} → {activeArrow.to}
              </div>
              <ChemText text={activeArrow.description} className="chem-reading mt-1.5 text-[13px] leading-[1.75] text-foreground/90" />
              {activeArrow.orbital && (
                <div className="mt-2 border-t border-primary/15 pt-2 text-[12px] text-muted-foreground">
                  轨道：
                  <ChemText text={activeArrow.orbital} inline />
                </div>
              )}
            </div>
          )}

          {/* 物种详情 + 3D 联动 */}
          {activeSpecies ? (
            <div className="rounded-xl border border-border bg-muted/35 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[12px] text-muted-foreground">已选中物种</div>
                  <div className="mt-0.5 font-medium">{activeSpecies.name}</div>
                </div>
                {activeSpecies.smiles && (
                  <button
                    type="button"
                    onClick={() => onOpen3D(activeSpecies.smiles!)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-primary/40 bg-card px-2.5 py-1.5 text-[12.5px] font-medium text-primary-deep transition-colors hover:bg-primary/10"
                  >
                    <Atom className="h-3.5 w-3.5" />
                    在 3D 中查看
                  </button>
                )}
              </div>
              <div className="mt-2">
                <ChemText text={activeSpecies.formula} inline className="text-[15px]" />
              </div>
              <ChemText
                text={activeSpecies.note}
                className="chem-reading mt-1.5 text-[13px] leading-[1.75] text-muted-foreground"
              />
              {!activeSpecies.smiles && (
                <p className="mt-2 text-[11.5px] text-muted-foreground/80">该物种为瞬态或离子，暂不提供独立 3D 模型。</p>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border p-3.5 text-[12.5px] leading-[1.7] text-muted-foreground">
              点击左侧画布中的结构框，可查看该物种说明，并直接跳到下方三维分子查看器。
            </div>
          )}
        </div>
      </div>

      {/* 能量曲线 */}
      <div className="border-t border-border px-4 pt-4 pb-3 sm:px-6">
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="text-[13.5px] font-semibold">反应坐标 — 能量曲线</h4>
          <span className="text-[11.5px] text-muted-foreground">{SN2_MODULE.energyNote}</span>
        </div>
        <EnergyCurve currentStep={stepIndex} onSelectStep={selectStep} />
      </div>
    </div>
  )
}
