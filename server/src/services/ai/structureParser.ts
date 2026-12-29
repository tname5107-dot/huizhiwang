// structureParser.ts — 文章结构解析器
// 解析 Markdown 标题层级，建立章节→chunk 的映射关系
// 追问解析用：用户说"第二章"→ 找到 headingLevel=2 的第二个标题

export interface ChapterInfo {
  heading: string
  level: number        // 2=##, 3=###, 4=####
  chapterNumber: number // 同级别序号（1-based）
  startOffset: number
  endOffset: number
}

/**
 * Parse markdown headings to extract chapter structure.
 * Recognizes ##, ###, #### level headings.
 * Returns chapters ordered by appearance with per-level numbering.
 */
export function parseStructure(text: string): ChapterInfo[] {
  if (!text?.trim()) return []

  const headingRegex = /^(#{2,4})\s+(.+)$/gm
  const chapters: ChapterInfo[] = []
  const counters: Record<number, number> = {} // level → current number
  let match: RegExpExecArray | null

  while ((match = headingRegex.exec(text)) !== null) {
    const level = match[1].length
    const heading = match[2].trim()
    const startOffset = match.index

    counters[level] = (counters[level] || 0) + 1

    chapters.push({
      heading,
      level,
      chapterNumber: counters[level],
      startOffset,
      endOffset: text.length, // temporary, resolved below
    })
  }

  // Resolve end offsets: each chapter ends where the next one begins
  for (let i = 0; i < chapters.length; i++) {
    if (i + 1 < chapters.length) {
      chapters[i].endOffset = chapters[i + 1].startOffset
    } else {
      chapters[i].endOffset = text.length
    }
  }

  return chapters
}

/**
 * Resolve a user's chapter reference (e.g. "第二章", "第3章") to a ChapterInfo.
 * Returns null if the reference doesn't match any chapter in the structure.
 */
export function resolveChapterRef(
  chapters: ChapterInfo[],
  ref: string
): ChapterInfo | null {
  if (!chapters.length) return null

  // Match "第X章" or "第 X 章" pattern, supports Chinese and Arabic numerals
  const chineseNums: Record<string, number> = {
    '一': 1, '二': 2, '三': 3, '四': 4, '五': 5,
    '六': 6, '七': 7, '八': 8, '九': 9, '十': 10,
  }

  const match = ref.match(/第\s*([0-9零一二三四五六七八九十]+)\s*章/)
  if (!match) return null

  const numStr = match[1]
  let targetNum: number

  if (/^\d+$/.test(numStr)) {
    targetNum = parseInt(numStr, 10)
  } else {
    targetNum = chineseNums[numStr] ?? -1
  }

  if (targetNum < 1) return null

  // Find the chapter with matching number at level 2 (top-level chapters)
  const chapter = chapters.find(
    c => c.level === 2 && c.chapterNumber === targetNum
  )
  return chapter || null
}

/**
 * Get the heading path for a given position in the text.
 * Returns array like ["第一章：函数与极限", "1.1 函数的概念"]
 */
export function getHeadingPath(
  chapters: ChapterInfo[],
  offset: number
): string[] {
  const path: string[] = []
  for (const ch of chapters) {
    if (ch.startOffset <= offset && offset < ch.endOffset) {
      // Reset path to current heading depth (remove deeper headings that no longer apply)
      path.length = ch.level - 2
      path.push(ch.heading)
    }
  }
  return path
}
