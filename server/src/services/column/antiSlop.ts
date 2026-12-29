// Anti-AI-Slop engine — detects and scores AI-generated writing patterns
// Ported from d:/zhuanqian/workstation/content.py, adapted for educational column articles
// Reference: [[anti-slop-engine]]

// ── Banned AI cliché patterns (regex) ──
// These patterns are telltale signs of LLM-generated text in Chinese
const BANNED_PATTERNS: RegExp[] = [
  // AI 套话 (generic AI filler phrases)
  /值得注意的是/g,
  /总而言之/g,
  /综上所述/g,
  /众所周知/g,
  /不容忽视/g,
  /毋庸置疑/g,
  /在当今时代/g,
  /随着.{0,6}的发展/g,
  /让我们一起来探索/g,
  /大家知道吗/g,
  /深入探讨/g,
  /全面解析/g,
  /系统梳理/g,
  /不仅仅.{0,6}更/g,

  // 教育专栏特有的 AI 味 (education-specific AI patterns)
  /通过以上分析我们可以看出/g,
  /希望这篇文章能够帮助/g,
  /相信大家已经对.{0,10}有了/g,
  /让我们一起来看看/g,
  /接下来.*让我们.*深入/g,
  /首先.*其次.*最后.*总之/g,
  /第一.*第二.*第三.{0,4}第[四五六]/g,
  /此外.*另外.*不仅如此/g,
  /更重要的是/g,

  // 过度使用连接词 (excessive discourse markers)
  /(然而|但是|因此|所以|于是|接着|然后|此外|另外|不仅如此|更重要的是)(?=[，。])/g,
]

// ── Structural AI patterns (not regex, detected by analysis) ──
export interface SlopHit {
  pattern: string
  match: string
  position: number
}

export interface SlopScore {
  score: number        // 0-100, higher = more AI-like
  level: 'safe' | 'suspect' | 'ai-like'
  hits: SlopHit[]
  suggestions: string[]
}

/**
 * Scan text for AI cliché patterns.
 * Returns array of hits with position info.
 */
export function auditContent(text: string): SlopHit[] {
  const hits: SlopHit[] = []
  for (const pattern of BANNED_PATTERNS) {
    // Reset lastIndex for global regex
    pattern.lastIndex = 0
    let match: RegExpExecArray | null
    while ((match = pattern.exec(text)) !== null) {
      hits.push({
        pattern: pattern.source,
        match: match[0],
        position: match.index,
      })
    }
  }
  return hits
}

/**
 * Score text on "AI-likeness" scale: 0 (human) → 100 (obviously AI).
 * Adapted for educational articles (2000-4000 chars).
 */
export function getSlopScore(text: string): SlopScore {
  const hits = auditContent(text)
  // Base score: each banned pattern hit adds 10 points (scaled for long-form)
  let score = Math.min(hits.length * 10, 100)

  const suggestions: string[] = []

  // ── Structural checks ──

  // 1. Paragraph length uniformity (AI tends to produce uniform paragraph sizes)
  const paragraphs = text.split(/\n\n+/).filter(p => p.trim().length > 20)
  if (paragraphs.length >= 4) {
    const lengths = paragraphs.map(p => p.length)
    const avgLen = lengths.reduce((a, b) => a + b, 0) / lengths.length
    const variance = lengths.reduce((sum, l) => sum + (l - avgLen) ** 2, 0) / lengths.length
    const cv = Math.sqrt(variance) / avgLen // coefficient of variation
    if (cv < 0.25) {
      score += 15
      suggestions.push('段落长度过于均匀，建议调整段落节奏（长短交替）')
    }
  }

  // 2. Punctuation count too low (AI text tends to have longer sentences, fewer natural breaks)
  const punctCount = (text.match(/[，。！？,\.!\?]/g) || []).length
  if (text.length > 0 && punctCount / text.length < 0.06) {
    score += 8
    suggestions.push('标点密度偏低，句子可能过长，建议增加自然断句')
  }

  // 3. Ordered-list pattern (首先…其次…最后…) — strong AI indicator
  if (/首先.{2,20}其次.{2,20}最后/.test(text)) {
    score += 15
    suggestions.push('检测到"首先…其次…最后…"模式，这是典型的 AI 表达，建议换成自然叙述')
  }
  if (/第一.{2,20}第二.{2,20}第三/.test(text)) {
    score += 15
    suggestions.push('检测到"第一…第二…第三…"列举模式，建议换成更自然的表达')
  }

  // 4. Excessive discourse markers
  const discourseMarkerCount = (text.match(/(此外|另外|不仅如此|更重要的是|总而言之|综上所述)/g) || []).length
  if (discourseMarkerCount > 2) {
    score += Math.min((discourseMarkerCount - 2) * 5, 20)
    suggestions.push(`过渡词过多（${discourseMarkerCount}处），建议删减"此外/另外/不仅如此"等词`)
  }

  // 5. Closing cliché (AI loves to end with "希望这篇...")
  if (/希望.{0,4}(这篇|本文|这).{0,6}(能够|可以|对.{0,4}有)/.test(text)) {
    score += 8
    suggestions.push('结尾有 AI 套话感，建议用更自然的方式收尾（如反问、行动号召、留白）')
  }

  // 6. Excessive markdown formatting (too many bold/headers = AI trying too hard)
  const boldCount = (text.match(/\*\*[^*]+\*\*/g) || []).length
  if (boldCount > text.length / 300) {
    score += 5
    suggestions.push('加粗过多，适度使用即可')
  }

  // 7. Emoji density check (AI tends to over-decorate)
  const emojiCount = (text.match(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu) || []).length
  if (emojiCount > text.length / 200) {
    score += 5
    suggestions.push('emoji 使用过多，适度减少')
  }

  // Clamp score
  score = Math.min(Math.round(score), 100)

  // Level classification (adjusted for long-form educational content)
  const level: SlopScore['level'] =
    score < 25 ? 'safe' : score < 55 ? 'suspect' : 'ai-like'

  return { score, level, hits, suggestions }
}

/**
 * Quick check — returns true if the text passes the slop test (score < threshold).
 */
export function isHumanLike(text: string, threshold = 30): boolean {
  return getSlopScore(text).score < threshold
}

/**
 * Generate a de-AI-ify prompt for the LLM to rewrite flagged passages.
 */
export function buildDeSlopPrompt(text: string, score: SlopScore): string {
  const hitSamples = score.hits.slice(0, 5).map(h => `"${h.match}"`).join('、')
  const suggestionLines = score.suggestions.map(s => `- ${s}`).join('\n')

  return `以下文章有较明显的 AI 生成痕迹（AI 味指数：${score.score}/100）。

检测到的 AI 套话：${hitSamples || '（结构层面）'}

改进建议：
${suggestionLines}

请对文章进行「去 AI 味」改写，遵循以下规则：
1. 删除所有 AI 套话（"值得注意的是""总而言之""综上所述""众所周知"等绝对不能用）
2. 段落长度不要均匀——有的段落 1-2 句话独立成段，有的 4-5 句讲透一个点
3. 把"首先…其次…最后…"改写成更自然的叙事节奏
4. 适度加入个人化表达："我自己的体会是""当时学这里也卡了很久""后来才发现…"
5. 结尾不要用"希望这篇文章能够帮助…"，换成更含蓄的收尾
6. 保留所有技术内容和知识点，只改表达方式
7. 不要加 emoji 装饰
8. 输出完整的改写后文章，保持原标题和章节结构`
}
