// WritingAssistantPage — AI 写作助手独立页面
// 左侧：编辑器 + 工具栏，右侧：AI 功能面板
import { useState, useCallback } from 'react'
import { RichTextEditor } from '@/components/ui/richtext-editor'
import { WritingPanel } from '@/components/writing/WritingPanel'
import { BrushRevealHeading } from '@/animations/BrushReveal'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import {
  FileText, Edit3, ArrowLeftRight, Download, Eye, EyeOff,
} from 'lucide-react'

export default function WritingAssistantPage() {
  const [editorContent, setEditorContent] = useState('')
  const [plainText, setPlainText] = useState('') // For AI input
  const [showPreview, setShowPreview] = useState(false)
  const [activeTab, setActiveTab] = useState<'write' | 'ai'>('write')

  // Update plain text version when HTML changes
  const handleEditorChange = useCallback((html: string) => {
    setEditorContent(html)
    // Strip HTML tags for AI processing
    const temp = document.createElement('div')
    temp.innerHTML = html
    setPlainText(temp.textContent || temp.innerText || '')
  }, [])

  const handleApplyToEditor = useCallback((text: string) => {
    // Convert markdown-ish text to HTML for the editor
    const html = text
      .split('\n\n')
      .map(p => p.trim())
      .filter(Boolean)
      .map(p => {
        if (p.startsWith('# ')) return `<h2>${p.slice(2)}</h2>`
        if (p.startsWith('## ')) return `<h3>${p.slice(3)}</h3>`
        if (p.startsWith('- ')) return `<ul><li>${p.slice(2)}</li></ul>`
        return `<p>${p}</p>`
      })
      .join('')
    setEditorContent(html)
    // Switch back to write tab to see the result
    setActiveTab('write')
  }, [])

  const handleExport = useCallback(() => {
    const blob = new Blob([editorContent], { type: 'text/html' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'article.html'
    a.click()
    URL.revokeObjectURL(url)
  }, [editorContent])

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <BrushRevealHeading as="h1" className="text-2xl">
          AI 写作助手
        </BrushRevealHeading>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => setShowPreview(!showPreview)}
          >
            {showPreview ? <Edit3 className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {showPreview ? '编辑' : '预览'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={handleExport}
            disabled={!editorContent}
          >
            <Download className="w-4 h-4" />
            导出 HTML
          </Button>
        </div>
      </div>

      {/* Mobile tabs */}
      <div className="lg:hidden">
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'write' | 'ai')}>
          <TabsList className="w-full">
            <TabsTrigger value="write" className="flex-1 gap-1.5">
              <Edit3 className="w-3.5 h-3.5" /> 撰写
            </TabsTrigger>
            <TabsTrigger value="ai" className="flex-1 gap-1.5">
              <ArrowLeftRight className="w-3.5 h-3.5" /> AI 工具
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Main layout: editor left + AI panel right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Editor area */}
        <div className={cn(
          'lg:col-span-2 space-y-3',
          activeTab === 'ai' && 'hidden lg:block' // On mobile, hide when AI tab active
        )}>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <FileText className="w-4 h-4" />
            编辑器
            <span className="text-xs">
              （支持 Markdown 快捷输入：## 标题、- 列表、**粗体**）
            </span>
          </div>

          {showPreview ? (
            <div
              className="prose prose-sm max-w-none border rounded-lg p-6 bg-background min-h-[500px]"
              dangerouslySetInnerHTML={{ __html: editorContent || '<p class="text-muted-foreground">在编辑器中输入内容后点击预览...</p>' }}
            />
          ) : (
            <RichTextEditor
              value={editorContent}
              onChange={handleEditorChange}
              placeholder="开始写作，或者使用右侧 AI 工具辅助..."
              className="min-h-[500px]"
            />
          )}

          {/* Word count */}
          <p className="text-xs text-muted-foreground">
            {plainText.replace(/\s/g, '').length} 字 · 预计阅读 {
              Math.max(1, Math.ceil(plainText.replace(/\s/g, '').length / 400))
            } 分钟
          </p>
        </div>

        {/* AI panel */}
        <div className={cn(
          'space-y-3',
          activeTab === 'write' && 'hidden lg:block' // On mobile, hide when write tab active
        )}>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ArrowLeftRight className="w-4 h-4" />
            AI 工具
          </div>

          <WritingPanel
            initialText={plainText}
            onApply={handleApplyToEditor}
            className="sticky top-20"
          />
        </div>
      </div>
    </div>
  )
}
