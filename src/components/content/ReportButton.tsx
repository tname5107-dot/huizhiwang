import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Flag } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'

const REPORT_REASONS = [
  { value: 'spam', label: '垃圾广告' },
  { value: 'inappropriate', label: '不当内容' },
  { value: 'misinformation', label: '虚假信息' },
  { value: 'harassment', label: '骚扰/攻击' },
  { value: 'copyright', label: '侵权' },
  { value: 'other', label: '其他' },
]

interface ReportButtonProps {
  contentId: string
  onReported?: () => void
}

export function ReportButton({ contentId, onReported }: ReportButtonProps) {
  const { user } = useAuthStore()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('spam')
  const [detail, setDetail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  if (!user) return null

  const handleSubmit = async () => {
    setSubmitting(true)
    setError('')
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content_id: contentId, reason, detail: detail.trim() }),
    })
    if (res.ok) {
      setDone(true)
      onReported?.()
    } else {
      const data = await res.json()
      setError(data.error || '举报失败')
    }
    setSubmitting(false)
  }

  if (done) {
    return (
      <Button variant="outline" size="sm" disabled className="gap-1.5">
        <Flag className="w-3.5 h-3.5" />
        已举报
      </Button>
    )
  }

  return (
    <div className="relative">
      <Button variant="outline" size="sm" onClick={() => setOpen(!open)} className="gap-1.5">
        <Flag className="w-3.5 h-3.5" />
        举报
      </Button>

      {open && (
        <div className="absolute top-full right-0 mt-2 w-80 bg-popover border shadow-lg rounded-xl p-4 z-50">
          <h4 className="font-medium text-sm mb-3">举报内容</h4>
          <div className="space-y-3">
            <Select value={reason} onValueChange={(v: string | null) => setReason(v ?? 'spam')}>
              <SelectTrigger size="sm" className="bg-secondary/20 border-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REPORT_REASONS.map(r => (
                  <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Textarea
              placeholder="补充说明（可选）"
              value={detail}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setDetail(e.target.value)}
              rows={3}
              className="bg-secondary/20 border-0 resize-none text-sm"
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setOpen(false)}>取消</Button>
              <Button size="sm" onClick={handleSubmit} disabled={submitting}>
                {submitting ? '提交中...' : '提交举报'}
              </Button>
            </div>
          </div>
        </div>
      )
      }
    </div>
  )
}
