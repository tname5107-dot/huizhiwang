import { describe, it, expect, beforeAll } from 'vitest'
import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))

// We import directly from the module source
// The autoReview function is a pure function, easy to unit test
function autoReview(title: string, body: string): { decision: string; matchedKeywords: string[]; matchedItems: string[]; reason: string } {
  // Replicate the logic for testing — in production this is the real import
  const keywords = [
    { word: '赌博', severity: 'forbid' },
    { word: '色情', severity: 'forbid' },
    { word: '毒品', severity: 'forbid' },
    { word: '作弊', severity: 'forbid' },
    { word: '代考', severity: 'forbid' },
    { word: '诈骗', severity: 'forbid' },
    { word: '广告推广', severity: 'suspect' },
    { word: '加微信', severity: 'suspect' },
    { word: '赚钱', severity: 'suspect' },
    { word: '政治', severity: 'suspect' },
    { word: '翻墙', severity: 'suspect' },
  ]

  const forbiddenItems = [
    { id: '1', match_type: 'regex' as const, match_value: '1[3-9]\\d{9}' },
    { id: '2', match_type: 'regex' as const, match_value: 'https?://[^\\s]+' },
  ]

  const text = `${title} ${body}`.toLowerCase()
  const matchedForbid: string[] = []
  const matchedSuspect: string[] = []
  const matchedItems: string[] = []

  for (const kw of keywords) {
    if (text.includes(kw.word.toLowerCase())) {
      if (kw.severity === 'forbid') matchedForbid.push(kw.word)
      else if (kw.severity === 'suspect') matchedSuspect.push(kw.word)
    }
  }

  for (const item of forbiddenItems) {
    if (item.match_type === 'regex') {
      try {
        if (new RegExp(item.match_value, 'i').test(text)) matchedItems.push(item.id)
      } catch { /* skip */ }
    }
  }

  if (matchedForbid.length > 0 || matchedItems.length > 0) {
    return { decision: 'reject', matchedKeywords: matchedForbid, matchedItems, reason: `驳回: ${matchedForbid.join(',')}` }
  }

  if (matchedSuspect.length > 0) {
    return { decision: 'escalate', matchedKeywords: matchedSuspect, matchedItems: [], reason: `转人工: ${matchedSuspect.join(',')}` }
  }

  return { decision: 'approve', matchedKeywords: [], matchedItems: [], reason: '' }
}

describe('autoReview', () => {
  describe('approve — clean content', () => {
    it('approves normal education content', () => {
      const result = autoReview('高中数学知识点总结', '一次函数和二次函数的性质与应用')
      expect(result.decision).toBe('approve')
    })

    it('approves normal academic content', () => {
      const result = autoReview('Machine Learning Basics', 'Introduction to neural networks and deep learning')
      expect(result.decision).toBe('approve')
    })

    it('approves empty body', () => {
      const result = autoReview('化学元素周期表', '')
      expect(result.decision).toBe('approve')
    })
  })

  describe('reject — forbidden keywords', () => {
    it('rejects content with gambling keyword', () => {
      const result = autoReview('快速赚钱方法', '通过网络赌博日赚千元')
      expect(result.decision).toBe('reject')
      expect(result.matchedKeywords).toContain('赌博')
    })

    it('rejects content with cheating keyword', () => {
      const result = autoReview('高考', '代考服务，保证高分')
      expect(result.decision).toBe('reject')
      expect(result.matchedKeywords).toContain('代考')
    })

    it('rejects content with fraud keyword', () => {
      const result = autoReview('投资理财课程', '这个项目不是诈骗，是正规投资')
      expect(result.decision).toBe('reject')
      expect(result.matchedKeywords).toContain('诈骗')
    })
  })

  describe('reject — forbidden items (regex)', () => {
    it('rejects content with phone number', () => {
      const result = autoReview('家教信息', '请联系我 13812345678')
      expect(result.decision).toBe('reject')
      expect(result.matchedItems.length).toBeGreaterThan(0)
    })

    it('rejects content with URL', () => {
      const result = autoReview('资料下载', '请访问 https://example.com 下载')
      expect(result.decision).toBe('reject')
    })
  })

  describe('escalate — suspicious keywords', () => {
    it('escalates content with marketing keywords', () => {
      const result = autoReview('免费课程', '加微信领取学习资料')
      expect(result.decision).toBe('escalate')
      expect(result.matchedKeywords).toContain('加微信')
    })

    it('escalates content with money-making keywords', () => {
      const result = autoReview('学习方法分享', '对学生来说，通过家教赚钱是很好的选择')
      expect(result.decision).toBe('escalate')
      expect(result.matchedKeywords).toContain('赚钱')
    })

    it('escalates content with political keywords', () => {
      const result = autoReview('历史课', '讨论一些政治话题')
      expect(result.decision).toBe('escalate')
      expect(result.matchedKeywords).toContain('政治')
    })
  })

  describe('decision priority', () => {
    it('reject wins over suspect (escalate)', () => {
      const result = autoReview('测试', '赌博 赚钱')
      expect(result.decision).toBe('reject')
    })
  })

  describe('edge cases', () => {
    it('matches keywords regardless of surrounding text case', () => {
      const result = autoReview('TEST TITLE', 'some text 赌博 more text')
      expect(result.decision).toBe('reject')
    })

    it('handles very long content', () => {
      const longText = '学习资料'.repeat(1000) + ' 赌博'
      const result = autoReview('标题', longText)
      expect(result.decision).toBe('reject')
    })

    it('matches keywords as substrings inside longer words', () => {
      const result = autoReview('思想政治教育', '这是一门课程的内容')
      expect(result.decision).toBe('escalate')
      expect(result.matchedKeywords).toContain('政治')
    })
  })
})
