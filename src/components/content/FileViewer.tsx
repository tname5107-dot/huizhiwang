import { useState, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Download, Search, ChevronLeft, ChevronRight, X, FileText, Image } from 'lucide-react'

interface FileViewerProps {
  fileUrl: string
  fileName: string
  fileType: string
  knowledgeId?: string
}

interface SearchMatch {
  position: number
  context: string
}

export function FileViewer({ fileUrl, fileName, fileType, knowledgeId }: FileViewerProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [matches, setMatches] = useState<SearchMatch[]>([])
  const [currentMatch, setCurrentMatch] = useState(0)
  const [searchError, setSearchError] = useState('')
  const [showSearch, setShowSearch] = useState(false)

  const isPDF = fileType === 'application/pdf'
  const isImage = fileType.startsWith('image/')
  const isText = fileType.startsWith('text/')

  const handleSearch = useCallback(async () => {
    if (!searchQuery.trim() || !knowledgeId) return
    setSearching(true)
    setSearchError('')
    try {
      const res = await fetch(`/api/knowledge/${knowledgeId}/search?q=${encodeURIComponent(searchQuery.trim())}`)
      const data = await res.json()
      if (res.ok) {
        setMatches(data.matches || [])
        setCurrentMatch(0)
        if (data.matchCount === 0) setSearchError('未找到匹配内容')
      } else {
        setSearchError(data.error || '搜索失败')
      }
    } catch {
      setSearchError('搜索请求失败')
    }
    setSearching(false)
  }, [searchQuery, knowledgeId])

  const highlightText = (text: string, query: string) => {
    if (!query) return text
    const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'))
    return parts.map((part, i) =>
      part.toLowerCase() === query.toLowerCase()
        ? <mark key={i} className="bg-yellow-300 text-black rounded-sm px-0.5">{part}</mark>
        : part
    )
  }

  if (isImage) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold font-[family-name:var(--font-heading)]">{fileName}</h3>
          <a href={fileUrl} download={fileName}>
            <Button variant="outline" size="sm" className="gap-1.5">
              <Download className="w-3.5 h-3.5" />下载
            </Button>
          </a>
        </div>
        <img src={fileUrl} alt={fileName} className="w-full rounded-xl shadow-sm" />
      </div>
    )
  }

  if (isText) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold font-[family-name:var(--font-heading)]">{fileName}</h3>
          <div className="flex items-center gap-2">
            {knowledgeId && (
              <Button variant="ghost" size="sm" onClick={() => setShowSearch(!showSearch)} className="gap-1.5">
                <Search className="w-3.5 h-3.5" />搜索
              </Button>
            )}
            <a href={fileUrl} download={fileName}>
              <Button variant="outline" size="sm" className="gap-1.5">
                <Download className="w-3.5 h-3.5" />下载
              </Button>
            </a>
          </div>
        </div>

        {showSearch && (
          <div className="flex gap-2">
            <Input
              placeholder="搜索文档内容..."
              value={searchQuery}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
              onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter') handleSearch() }}
              className="bg-secondary/20 border-0 flex-1"
            />
            <Button size="sm" onClick={handleSearch} disabled={searching} className="gap-1.5">
              <Search className="w-3.5 h-3.5" />{searching ? '搜索中...' : '搜索'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setShowSearch(false); setMatches([]); setSearchQuery(''); setSearchError('') }}>
              <X className="w-3.5 h-3.5" />
            </Button>
          </div>
        )}

        {searchError && <p className="text-sm text-muted-foreground">{searchError}</p>}

        {matches.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Badge variant="secondary" className="text-xs font-normal bg-primary/8 text-primary">
                找到 {matches.length} 处匹配
              </Badge>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" onClick={() => setCurrentMatch(c => Math.max(0, c - 1))} disabled={currentMatch === 0}>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </Button>
                <span className="text-xs text-muted-foreground">{currentMatch + 1}/{matches.length}</span>
                <Button variant="ghost" size="sm" onClick={() => setCurrentMatch(c => Math.min(matches.length - 1, c + 1))} disabled={currentMatch === matches.length - 1}>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
            <Card className="border-0 shadow-sm bg-secondary/20">
              <CardContent className="p-4 text-sm font-mono leading-relaxed max-h-48 overflow-y-auto">
                <div className="current-match bg-yellow-100/50 rounded p-2">
                  {matches[currentMatch] ? highlightText(matches[currentMatch].context, searchQuery) : null}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        <Card className="border-0 shadow-sm">
          <CardContent className="p-6 max-h-[600px] overflow-y-auto">
            <iframe src={fileUrl} className="w-full min-h-[400px] border-0 rounded" title={fileName} />
          </CardContent>
        </Card>
      </div>
    )
  }

  if (isPDF) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-lg font-semibold font-[family-name:var(--font-heading)]">{fileName}</h3>
          <div className="flex items-center gap-2">
            {knowledgeId && (
              <Button variant="ghost" size="sm" onClick={() => setShowSearch(!showSearch)} className="gap-1.5">
                <Search className="w-3.5 h-3.5" />搜索
              </Button>
            )}
            <a href={fileUrl} download={fileName}>
              <Button variant="outline" size="sm" className="gap-1.5">
                <Download className="w-3.5 h-3.5" />下载
              </Button>
            </a>
          </div>
        </div>

        {showSearch && (
          <div className="flex gap-2">
            <Input
              placeholder="搜索文档内容..."
              value={searchQuery}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
              onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter') handleSearch() }}
              className="bg-secondary/20 border-0 flex-1"
            />
            <Button size="sm" onClick={handleSearch} disabled={searching} className="gap-1.5">
              <Search className="w-3.5 h-3.5" />{searching ? '搜索中...' : '搜索'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setShowSearch(false); setMatches([]); setSearchQuery(''); setSearchError('') }}>
              <X className="w-3.5 h-3.5" />
            </Button>
          </div>
        )}

        {searchError && <p className="text-sm text-muted-foreground">{searchError}</p>}

        {matches.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Badge variant="secondary" className="text-xs font-normal bg-primary/8 text-primary">
                找到 {matches.length} 处匹配
              </Badge>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" onClick={() => setCurrentMatch(c => Math.max(0, c - 1))} disabled={currentMatch === 0}>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </Button>
                <span className="text-xs text-muted-foreground">{currentMatch + 1}/{matches.length}</span>
                <Button variant="ghost" size="sm" onClick={() => setCurrentMatch(c => Math.min(matches.length - 1, c + 1))} disabled={currentMatch === matches.length - 1}>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
            <Card className="border-0 shadow-sm bg-yellow-50/50">
              <CardContent className="p-4 text-sm leading-relaxed max-h-32 overflow-y-auto">
                {highlightText(matches[currentMatch]?.context || '', searchQuery)}
              </CardContent>
            </Card>
          </div>
        )}

        {/* PDF viewer — browser native */}
        <div className="bg-secondary/5 rounded-xl overflow-hidden">
          <iframe
            src={fileUrl}
            className="w-full min-h-[600px] border-0"
            title={fileName}
          />
        </div>
      </div>
    )
  }

  // Office documents: download only
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-primary" />
          <h3 className="text-lg font-semibold font-[family-name:var(--font-heading)]">{fileName}</h3>
        </div>
        <a href={fileUrl} download={fileName}>
          <Button variant="outline" size="sm" className="gap-1.5">
            <Download className="w-3.5 h-3.5" />下载查看
          </Button>
        </a>
      </div>
      <Card className="border-0 shadow-sm bg-secondary/20">
        <CardContent className="p-8 text-center">
          <FileText className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Office 文档暂不支持在线预览</p>
          <p className="text-xs text-muted-foreground mt-1">请下载后使用本地应用打开</p>
        </CardContent>
      </Card>
    </div>
  )
}

// Text viewer for when the extracted text should be displayed inline
export function ExtractedTextViewer({ text, fileName }: { text: string; fileName: string }) {
  if (!text) return null

  return (
    <Card className="border-0 shadow-sm mb-6">
      <CardContent className="p-6">
        <div className="flex items-center gap-2 mb-3">
          <Image className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold font-[family-name:var(--font-heading)]">{fileName} — 文本内容</h3>
        </div>
        <div className="text-sm leading-relaxed whitespace-pre-wrap max-h-[500px] overflow-y-auto bg-secondary/10 rounded-lg p-4">
          {text.slice(0, 10000)}
          {text.length > 10000 && <p className="text-muted-foreground mt-2 text-xs">... 文本过长，仅显示前10000字符</p>}
        </div>
      </CardContent>
    </Card>
  )
}
