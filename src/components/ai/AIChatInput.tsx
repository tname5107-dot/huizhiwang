// AIChatInput — chat input with module selector, image upload, and send button
import { useState, useRef, type KeyboardEvent, type ChangeEvent } from 'react'
import { Send, Loader2, ImageIcon, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AI_MODULE_LABELS } from '@/types'
import type { AiModule } from '@/types'

export interface ChatSendData {
  message: string
  imageBase64?: string
  imageMimeType?: string
}

interface AIChatInputProps {
  onSend: (data: ChatSendData) => void
  loading?: boolean
  module?: AiModule | null
  onModuleChange?: (module: AiModule | null) => void
  placeholder?: string
  /** Enable image upload button (default true) */
  allowImage?: boolean
}

export function AIChatInput({ onSend, loading, module, onModuleChange, placeholder, allowImage = true }: AIChatInputProps) {
  const [input, setInput] = useState('')
  const [attachedImage, setAttachedImage] = useState<{ base64: string; mimeType: string; previewUrl: string } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleSend = () => {
    const trimmed = input.trim()
    if ((!trimmed && !attachedImage) || loading) return
    onSend({
      message: trimmed,
      imageBase64: attachedImage?.base64,
      imageMimeType: attachedImage?.mimeType,
    })
    setInput('')
    setAttachedImage(null)
    inputRef.current?.focus()
  }

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleImageSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Max 10MB
    if (file.size > 10 * 1024 * 1024) {
      alert('图片大小不能超过 10MB')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result as string
      // dataUrl format: "data:image/png;base64,xxxxx"
      const [header, base64] = dataUrl.split(',')
      const mimeType = header.split(':')[1]?.split(';')[0] || 'image/png'
      setAttachedImage({ base64, mimeType, previewUrl: dataUrl })
    }
    reader.readAsDataURL(file)
    // Reset so same file can be re-selected
    e.target.value = ''
  }

  const removeImage = () => {
    setAttachedImage(null)
  }

  return (
    <div className="flex items-end gap-2 p-3 border-t border-border/50 bg-card/50">
      <div className="flex-1 flex flex-col gap-1.5">
        {onModuleChange && (
          <div className="flex gap-1.5 flex-wrap">
            <button
              onClick={() => onModuleChange(null)}
              className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${
                !module
                  ? 'bg-primary/10 text-primary border-primary/20'
                  : 'bg-muted/50 text-muted-foreground/65 border-border/40 hover:bg-muted'
              }`}
            >
              全部
            </button>
            {(Object.entries(AI_MODULE_LABELS) as [AiModule, string][]).map(([key, label]) => (
              <button
                key={key}
                onClick={() => onModuleChange(key)}
                className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${
                  module === key
                    ? 'bg-primary/10 text-primary border-primary/20'
                    : 'bg-muted/50 text-muted-foreground/65 border-border/40 hover:bg-muted'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {/* Image preview */}
        {attachedImage && (
          <div className="relative inline-flex">
            <img
              src={attachedImage.previewUrl}
              alt="附件预览"
              className="h-16 rounded-lg border border-border/50 object-contain"
            />
            <button
              onClick={removeImage}
              className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center shadow-sm"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
        <Input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder || (allowImage ? '输入问题或上传图片...' : '输入你的问题...')}
          disabled={loading}
          className="border-0 bg-transparent h-9 px-0 text-sm focus-visible:ring-0"
        />
      </div>
      {/* Image upload button */}
      {allowImage && (
        <>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageSelect}
            className="hidden"
          />
          <Button
            size="icon"
            variant="ghost"
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
            className="shrink-0 h-9 w-9"
            title="上传图片"
          >
            <ImageIcon className="w-4 h-4" />
          </Button>
        </>
      )}
      <Button
        size="icon"
        variant="ghost"
        onClick={handleSend}
        disabled={(!input.trim() && !attachedImage) || loading}
        className="shrink-0 h-9 w-9"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
      </Button>
    </div>
  )
}
