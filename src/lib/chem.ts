/**
 * 化学文本渲染层
 *
 * 约定：文本为 Markdown + `$...$` 混排，`$...$` 内用 mhchem 的 `\ce{}` 写化学式，
 * 例：`$\\ce{2H2 + O2 -> 2H2O}$`、`$\\ce{Fe^3+ + 3OH- -> Fe(OH)3 v}$`、`$\\ce{N2 + 3H2 <=> 2NH3}$`。
 *
 * KaTeX 负责公式与化学式，marked 负责 Markdown，DOMPurify 负责清洗 HTML，
 * 两者结合后交给 ChemText 组件一次性输出。
 */
import katex from 'katex'
import 'katex/contrib/mhchem'
import 'katex/dist/katex.min.css'
import { marked } from 'marked'
import DOMPurify from 'dompurify'

// 私有区字符做占位符，避免与正文冲突，也不会被 Markdown / DOMPurify 改写
const PH_OPEN = '\uE000'
const PH_CLOSE = '\uE001'

const MATH_PATTERN = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g

export interface MathSegment {
  tex: string
  display: boolean
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** 把一段 TeX 渲染为 KaTeX HTML（失败时降级为原始文本，不抛错） */
export function renderTex(tex: string, display = false): string {
  try {
    return katex.renderToString(tex.trim(), {
      displayMode: display,
      throwOnError: false,
      strict: false,
      trust: false,
      output: 'htmlAndMathml',
    })
  } catch (err) {
    console.error('[chem] KaTeX 渲染失败:', tex, err)
    return `<code class="chem-tex-error">${escapeHtml(tex)}</code>`
  }
}

/** 拆出 `$...$` 与普通文本段，便于测试与自定义渲染 */
export function splitMath(text: string): Array<{ type: 'text' | 'math'; value: string; display: boolean }> {
  const segments: Array<{ type: 'text' | 'math'; value: string; display: boolean }> = []
  let lastIndex = 0

  for (const match of text.matchAll(MATH_PATTERN)) {
    const start = match.index ?? 0
    if (start > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, start), display: false })
    }
    const display = match[1] !== undefined
    segments.push({ type: 'math', value: (display ? match[1] : match[2]).trim(), display })
    lastIndex = start + match[0].length
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex), display: false })
  }
  return segments
}

function tokenize(text: string): { text: string; math: MathSegment[] } {
  const math: MathSegment[] = []
  const tokenized = text
    .replace(/[\uE000\uE001]/g, '')
    .replace(MATH_PATTERN, (_raw, displayTex, inlineTex) => {
      math.push({ tex: displayTex ?? inlineTex, display: displayTex !== undefined })
      return `${PH_OPEN}${math.length - 1}${PH_CLOSE}`
    })
  return { text: tokenized, math }
}

function fillMath(html: string, math: MathSegment[]): string {
  if (math.length === 0) return html
  return html.replace(/\uE000(\d+)\uE001/g, (_raw, index: string) => {
    const segment = math[Number(index)]
    return segment ? renderTex(segment.tex, segment.display) : ''
  })
}

/** Markdown + 化学公式 → 安全 HTML（块级，用于题干 / 解析 / 正文） */
export function renderMarkdownWithChem(markdown: string): string {
  if (!markdown) return ''
  const { text, math } = tokenize(markdown)
  const parsed = marked.parse(text, { async: false, gfm: true, breaks: true }) as string
  const clean = DOMPurify.sanitize(parsed)
  return fillMath(clean, math)
}

/** 纯文本 + 化学公式 → 安全 HTML（行内，用于选项 / 标签 / 摘要） */
export function renderInlineWithChem(text: string): string {
  if (!text) return ''
  const { text: tokenized, math } = tokenize(text)
  return fillMath(escapeHtml(tokenized), math)
}
