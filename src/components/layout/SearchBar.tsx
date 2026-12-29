import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Search } from 'lucide-react'

export function SearchBar() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<any[]>([])
  const [open, setOpen] = useState(false)
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    if (!query.trim() || query.trim().length < 2) {
      setResults([])
      setOpen(false)
      return
    }
    const timer = setTimeout(async () => {
      setSearching(true)
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}&limit=5`)
        const data = await res.json()
        setResults(data.items || [])
        setOpen(true)
      } catch { setResults([]) }
      setSearching(false)
    }, 300)
    return () => clearTimeout(timer)
  }, [query])

  const typeLabel: Record<string, string> = { knowledge: '知无涯', community: '社区', collaboration: '协作', news: '资讯' }
  const typePath: Record<string, string> = { knowledge: 'zhizhiwu', community: 'community', collaboration: 'collaboration', news: 'news' }

  const goToResult = (item: any) => {
    setOpen(false)
    setQuery('')
    navigate(`/${typePath[item.contentType]}/${item.id}`)
  }

  return (
    <div className="hidden lg:flex relative flex-1 max-w-xs mx-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground/65" />
        <Input
          placeholder="全站搜索..."
          value={query}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
          onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter' && query.trim()) { setOpen(false); navigate(`/search?q=${encodeURIComponent(query.trim())}`) } }}
          onFocus={() => { if (results.length > 0) setOpen(true) }}
          onBlur={() => setTimeout(() => setOpen(false), 200)}
          className="pl-9 pr-3 h-8 text-sm bg-card/95 backdrop-blur-sm border border-border/50 rounded-full focus-visible:ring-primary/20"
        />
        {searching && <div className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin" />}
      </div>

      {open && results.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-popover border border-border/60 shadow-[0_8px_30px_var(--shadow-ink-lg)] rounded-xl overflow-hidden z-50">
          {results.map((item: any) => (
            <button
              key={item.id}
              className="w-full text-left px-4 py-2.5 hover:bg-secondary/40 transition-colors flex items-center gap-3"
              onMouseDown={(e: React.MouseEvent) => { e.preventDefault(); goToResult(item) }}
            >
              <Badge variant="secondary" className="text-xs font-normal shrink-0 bg-primary/8 text-primary">
                {typeLabel[item.contentType] || item.contentType}
              </Badge>
              <span className="text-sm truncate">{item.title}</span>
            </button>
          ))}
          <button
            className="w-full text-center px-4 py-2 text-xs text-primary hover:bg-secondary/40 transition-colors border-t border-border/30"
            onMouseDown={(e: React.MouseEvent) => { e.preventDefault(); setOpen(false); setQuery(''); navigate(`/search?q=${encodeURIComponent(query.trim())}`) }}
          >
            查看全部结果
          </button>
        </div>
      )}
    </div>
  )
}
