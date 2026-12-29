import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import { renderInlineWithChem, renderMarkdownWithChem } from '@/lib/chem'

interface ChemTextProps {
  /** Markdown + `$...$` 混排文本，`$...$` 内用 `\ce{}` 写化学式 */
  text: string
  /** 行内模式：不解析 Markdown，只处理化学公式 */
  inline?: boolean
  className?: string
}

/**
 * 统一的化学文本组件：题干、选项、解析、评论都走这里。
 * 块级默认套 `prose`，行内用 `<span>`，避免在段内塞 `<p>`。
 */
export function ChemText({ text, inline = false, className }: ChemTextProps) {
  const html = useMemo(
    () => (inline ? renderInlineWithChem(text) : renderMarkdownWithChem(text)),
    [text, inline]
  )

  if (inline) {
    return (
      <span
        className={cn('chem-text break-words', className)}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    )
  }

  return (
    <div
      className={cn('chem-text prose prose-sm max-w-none dark:prose-invert', className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
