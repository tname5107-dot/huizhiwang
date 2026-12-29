import { useState, useRef, useEffect, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import * as pdfjsLib from 'pdfjs-dist'
import {
  ZoomIn, ZoomOut, ChevronLeft, ChevronRight, Download,
  Loader2, FileText, Columns2, Rows3, List, ArrowLeft,
} from 'lucide-react'

// Set PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/5.7.284/pdf.worker.min.mjs'

interface PdfPage {
  pageNum: number
  width: number
  height: number
  dataUrl: string
}

export function PdfReaderPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const pdfUrl = searchParams.get('url')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [pages, setPages] = useState<PdfPage[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [scale, setScale] = useState(1.5)
  const [showThumbnails, setShowThumbnails] = useState(true)
  const [dualPage, setDualPage] = useState(true)
  const [title, setTitle] = useState('PDF 阅读器')
  const viewportRef = useRef<HTMLDivElement>(null)

  // Load PDF
  useEffect(() => {
    if (!pdfUrl) {
      setError('未提供 PDF 文件 URL')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    const loadPdf = async () => {
      try {
        const doc = await pdfjsLib.getDocument(pdfUrl).promise
        setPdfDoc(doc)
        setTotalPages(doc.numPages)

        // Try to get document title from metadata
        try {
          const metadata = await doc.getMetadata()
          if ((metadata as any)?.info?.Title) {
            setTitle((metadata as any).info.Title)
          }
        } catch {}

        // Render first page batch
        renderPages(doc, 1, doc.numPages, scale)
      } catch (err) {
        console.error('PDF load error:', err)
        setError('无法加载 PDF 文件，请检查链接是否有效')
        setLoading(false)
      }
    }

    loadPdf()
  }, [pdfUrl])

  // Render pages
  const renderPages = useCallback(async (
    doc: pdfjsLib.PDFDocumentProxy,
    from: number,
    to: number,
    renderScale: number
  ) => {
    setLoading(true)
    const newPages: PdfPage[] = []

    for (let i = from; i <= to; i++) {
      try {
        const page = await doc.getPage(i)
        const viewport = page.getViewport({ scale: renderScale })
        const canvas = document.createElement('canvas')
        canvas.width = viewport.width
        canvas.height = viewport.height
        await page.render({
          canvas,
          viewport,
        }).promise

        newPages.push({
          pageNum: i,
          width: viewport.width,
          height: viewport.height,
          dataUrl: canvas.toDataURL(),
        })
      } catch (err) {
        console.error(`Failed to render page ${i}:`, err)
      }
    }

    setPages(prev => {
      const existing = new Map(prev.map(p => [p.pageNum, p]))
      newPages.forEach(p => existing.set(p.pageNum, p))
      return Array.from(existing.values()).sort((a, b) => a.pageNum - b.pageNum)
    })
    setLoading(false)
  }, [])

  // Re-render when scale changes
  useEffect(() => {
    if (pdfDoc) {
      setPages([])
      renderPages(pdfDoc, 1, pdfDoc.numPages, scale)
    }
  }, [scale, pdfDoc, renderPages])

  // Scroll to page
  const scrollToPage = (page: number) => {
    setCurrentPage(Math.max(1, Math.min(totalPages, page)))
    const el = document.getElementById(`pdf-page-${page}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleDownload = () => {
    if (pdfUrl) {
      const a = document.createElement('a')
      a.href = pdfUrl
      a.download = title || 'document.pdf'
      a.click()
    }
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file && file.type === 'application/pdf') {
      const url = URL.createObjectURL(file)
      navigate(`/reader?url=${encodeURIComponent(url)}`, { replace: true })
    }
  }

  // URL input fallback
  if (!pdfUrl) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center">
            <FileText className="w-10 h-10 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold font-mono text-foreground">PDF 阅读器</h1>
            <p className="text-sm text-muted-foreground mt-1">
              上传本地 PDF 文件或通过链接打开
            </p>
          </div>

          {/* File upload */}
          <label className="block p-8 border-2 border-dashed border-border rounded-2xl cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-colors">
            <input
              type="file"
              accept="application/pdf"
              onChange={handleFileUpload}
              className="hidden"
            />
            <FileText className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">
              拖拽 PDF 文件到此处，或<span className="text-primary">点击上传</span>
            </p>
            <p className="text-xs text-muted-foreground/50 mt-1">支持 PDF 格式</p>
          </label>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs text-muted-foreground">或</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          <p className="text-xs text-muted-foreground">
            通过 URL 参数 <code className="text-primary/70 bg-secondary px-1.5 py-0.5 rounded text-xs">?url=...</code> 打开 PDF
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top Toolbar */}
      <div className="sticky top-0 z-30 flex items-center gap-3 px-4 py-2.5 border-b border-border bg-card/90 backdrop-blur-xl">
        {/* Back */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate(-1)}
          className="gap-1"
        >
          <ArrowLeft className="w-4 h-4" />
        </Button>

        {/* Title */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground truncate">{title}</p>
        </div>

        {/* Page navigation */}
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => scrollToPage(currentPage - 1)}
            disabled={currentPage <= 1}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-xs text-muted-foreground whitespace-nowrap min-w-[4rem] text-center">
            {currentPage} / {totalPages}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => scrollToPage(currentPage + 1)}
            disabled={currentPage >= totalPages}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        {/* Zoom */}
        <div className="flex items-center gap-0.5">
          <Button variant="ghost" size="sm" onClick={() => setScale(s => Math.max(0.5, s - 0.25))}>
            <ZoomOut className="w-4 h-4" />
          </Button>
          <span className="text-xs text-muted-foreground w-12 text-center">
            {Math.round(scale * 100)}%
          </span>
          <Button variant="ghost" size="sm" onClick={() => setScale(s => Math.min(3, s + 0.25))}>
            <ZoomIn className="w-4 h-4" />
          </Button>
        </div>

        {/* Layout toggle */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setDualPage(!dualPage)}
          title={dualPage ? '单栏' : '双栏'}
        >
          {dualPage ? <Columns2 className="w-4 h-4" /> : <Rows3 className="w-4 h-4" />}
        </Button>

        {/* Thumbnails toggle */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowThumbnails(!showThumbnails)}
          title="缩略图"
        >
          <List className="w-4 h-4" />
        </Button>

        {/* Download */}
        <Button variant="ghost" size="sm" onClick={handleDownload}>
          <Download className="w-4 h-4" />
        </Button>
      </div>

      {/* Main content */}
      {loading && pages.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <span className="text-sm text-muted-foreground font-mono">加载 PDF...</span>
          </div>
        </div>
      ) : error ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-4">
            <FileText className="w-12 h-12 text-destructive/50 mx-auto" />
            <p className="text-sm text-destructive">{error}</p>
            <Button variant="outline" onClick={() => navigate('/reader')}>
              选择其他文件
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex">
          {/* Thumbnails sidebar */}
          {showThumbnails && (
            <div className="w-48 shrink-0 border-r border-border bg-muted/20 overflow-y-auto p-3 space-y-2 hidden md:block">
              <p className="text-[0.6rem] text-muted-foreground font-mono tracking-widest uppercase mb-2">
                缩略图 ({totalPages})
              </p>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => {
                const pageData = pages.find(pg => pg.pageNum === p)
                return (
                  <button
                    key={p}
                    onClick={() => scrollToPage(p)}
                    className={cn(
                      'w-full aspect-[3/4] rounded-lg border-2 transition-all overflow-hidden',
                      currentPage === p
                        ? 'border-primary shadow-sm'
                        : 'border-border/60 hover:border-border',
                    )}
                  >
                    {pageData ? (
                      <img
                        src={pageData.dataUrl}
                        alt={`Page ${p}`}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="w-full h-full bg-muted flex items-center justify-center">
                        <span className="text-xs text-muted-foreground">{p}</span>
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          )}

          {/* Reading viewport */}
          <div
            ref={viewportRef}
            className="flex-1 overflow-auto p-4 md:p-8 flex justify-center"
            style={{ background: '#f1f5f9' }}
          >
            {loading && pages.length > 0 && (
              <div className="fixed top-20 right-4 z-40">
                <Loader2 className="w-5 h-5 animate-spin text-primary" />
              </div>
            )}

            <div className={cn(
              'flex flex-col items-center gap-4',
              dualPage ? 'md:flex-row md:flex-wrap md:justify-center md:items-start' : ''
            )}>
              {pages.map(page => (
                <div
                  key={page.pageNum}
                  id={`pdf-page-${page.pageNum}`}
                  className="bg-white rounded-sm shadow-lg mb-2"
                  style={{
                    width: dualPage ? Math.min(page.width, 600) : Math.min(page.width, 800),
                  }}
                >
                  <img
                    src={page.dataUrl}
                    alt={`Page ${page.pageNum}`}
                    className="w-full h-auto"
                    loading="lazy"
                  />
                  <div className="text-center py-1.5 border-t border-border/30">
                    <span className="text-[0.6rem] text-muted-foreground font-mono">
                      第 {page.pageNum} / {totalPages} 页
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
