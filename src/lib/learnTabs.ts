/**
 * 学习台四段的唯一定义：页签、下拉导航、深链参数共用一份，
 * 避免「学 / 练 / 考 / 问」这类单字标签在多处漂移。
 */

export type LearnTabKey = 'knowledge' | 'practice' | 'exam' | 'qa'

export interface LearnTabMeta {
  key: LearnTabKey
  label: string
  desc: string
  path: string
  soon?: boolean
}

export const LEARN_TABS: LearnTabMeta[] = [
  { key: 'knowledge', label: '知识讲解', desc: '知识体系 · 符号与结构', path: '/learn' },
  { key: 'practice', label: '分节练习', desc: '分学段试做与解析', path: '/learn?tab=practice' },
  { key: 'exam', label: '模拟考试', desc: '组卷 · 计时 · 交卷判分', path: '/learn?tab=exam', soon: true },
  { key: 'qa', label: '化学答疑', desc: '题目上下文问答', path: '/learn?tab=qa', soon: true },
]

export const DEFAULT_LEARN_TAB: LearnTabKey = 'knowledge'

/** 旧深链（?tab=learn / practice / exam / ask）继续可用，统一映射到新取值 */
const TAB_ALIASES: Record<string, LearnTabKey> = {
  learn: 'knowledge',
  knowledge: 'knowledge',
  practice: 'practice',
  exam: 'exam',
  ask: 'qa',
  qa: 'qa',
}

export function normalizeLearnTab(raw: string | null | undefined): LearnTabKey {
  if (!raw) return DEFAULT_LEARN_TAB
  return TAB_ALIASES[raw] ?? DEFAULT_LEARN_TAB
}

/** 是否为需要改写到新取值的旧参数 */
export function isLegacyLearnTab(raw: string | null | undefined): boolean {
  return !!raw && raw in TAB_ALIASES && TAB_ALIASES[raw] !== raw
}
