import { useState } from 'react'
import { useSearchParams, Link, useNavigate } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { PasswordInput } from '@/components/ui/password-input'
import { PageBackground } from '@/components/decorative/PageBackground'

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 8) { setError('密码至少8位'); return }
    if (password !== confirm) { setError('两次密码不一致'); return }

    setLoading(true)
    setError('')
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password }),
    })
    setLoading(false)
    if (res.ok) {
      navigate('/login?reset=true')
    } else {
      const data = await res.json().catch(() => ({}))
      setError(data.error || '重置失败')
    }
  }

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4 relative">
        <PageBackground />
        <Card className="w-full max-w-sm shadow-lg">
          <CardContent className="p-6 text-center">
            <p className="text-muted-foreground mb-4">无效的重置链接</p>
            <Link to="/forgot-password" className="text-primary hover:underline text-sm">重新申请</Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 relative">
      <Card className="w-full max-w-sm shadow-lg">
        <CardContent className="p-6">
          <form onSubmit={handleSubmit}>
            <h2 className="text-lg font-bold mb-4 font-heading">重置密码</h2>
            <PasswordInput value={password} onChange={e => setPassword(e.target.value)} placeholder="新密码（至少8位）" className="mb-2" />
            <PasswordInput value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="确认新密码" className="mb-3" />
            {error && <p className="text-sm text-destructive mb-3">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? '重置中...' : '重置密码'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
