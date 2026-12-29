import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PageBackground } from '@/components/decorative/PageBackground'
import { ArrowLeft, Mail } from 'lucide-react'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.includes('@')) { setError('请输入有效邮箱'); return }
    setLoading(true)
    setError('')
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    })
    setLoading(false)
    if (res.ok) {
      setSent(true)
    } else {
      const data = await res.json().catch(() => ({}))
      setError(data.error || '发送失败')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 relative">
      <PageBackground />
      <Card className="w-full max-w-sm shadow-lg">
        <CardContent className="p-6">
          <Link to="/login" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4">
            <ArrowLeft className="w-4 h-4" /> 返回登录
          </Link>

          {sent ? (
            <div className="text-center py-4">
              <Mail className="w-12 h-12 text-primary/40 mx-auto mb-3" />
              <h2 className="text-lg font-bold mb-2 font-heading">邮件已发送</h2>
              <p className="text-sm text-muted-foreground">如果该邮箱已注册，你将收到重置密码的邮件。请检查收件箱。</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <h2 className="text-lg font-bold mb-1 font-heading">忘记密码</h2>
              <p className="text-sm text-muted-foreground mb-4">输入注册邮箱，我们将发送重置链接。</p>
              <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" className="mb-3" />
              {error && <p className="text-sm text-destructive mb-3">{error}</p>}
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? '发送中...' : '发送重置链接'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
