import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ShieldAlert } from 'lucide-react'

interface AppealButtonProps {
  contentId: string
  onAppealed?: () => void
}

export function AppealButton({ contentId, onAppealed }: AppealButtonProps) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const handleSubmit = async () => {
    if (!reason.trim()) return
    setSubmitting(true)
    setError('')
    const res = await fetch('/api/appeals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content_id: contentId, reason: reason.trim() }),
    })
    if (res.ok) {
      setDone(true)
      onAppealed?.()
    } else {
      const data = await res.json()
      setError(data.error || '申诉失败')
    }
    setSubmitting(false)
  }

  if (done) {
    return (
      <Button variant="outline" size="sm" disabled className="gap-1.5">
        <ShieldAlert className="w-3.5 h-3.5" />
        已申诉
      </Button>
    )
  }

  return (
    <div className="relative">
      <Button variant="outline" size="sm" onClick={() => setOpen(!open)} className="gap-1.5 text-[#00E5FF] border-[#00E5FF]/30 hover:bg-[#00E5FF]/10">
        <ShieldAlert className="w-3.5 h-3.5" />
        申诉
      </Button>

      {open && (
        <div className="absolute top-full right-0 mt-2 w-80 bg-popover border shadow-lg rounded-xl p-4 z-50">
          <h4 className="font-medium text-sm mb-3">内容申诉</h4>
          <div className="space-y-3">
            <Textarea
              placeholder="请说明申诉理由..."
              value={reason}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setReason(e.target.value)}
              rows={4}
              className="bg-secondary/20 border-0 resize-none text-sm"
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setOpen(false)}>取消</Button>
              <Button size="sm" onClick={handleSubmit} disabled={!reason.trim() || submitting}>
                {submitting ? '提交中...' : '提交申诉'}
              </Button>
            </div>
          </div>
        </div>
      )
      }
    </div>
  )
}
