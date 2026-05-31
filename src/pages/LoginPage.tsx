import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuthStore } from '@/store/authStore'
import { BookOpen, ArrowRight, LogIn, UserPlus } from 'lucide-react'

export function LoginPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { login } = useAuthStore()
  const navigate = useNavigate()

  const handleSubmit = async () => {
    if (!username.trim() || !password.trim()) return
    if (mode === 'register' && password !== confirmPassword) {
      setError('两次密码输入不一致')
      return
    }
    setLoading(true)
    setError('')

    const url = mode === 'login' ? '/api/auth/login' : '/api/auth/register'
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })
    if (res.ok) {
      const data = await res.json()
      login(data.user)
      navigate('/')
    } else {
      const data = await res.json()
      setError(data.error || (mode === 'login' ? '登录失败' : '注册失败'))
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-20 left-1/4 w-72 h-72 bg-primary/3 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-20 right-1/4 w-96 h-96 bg-accent/3 rounded-full blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary text-primary-foreground mb-4 shadow-lg shadow-primary/20">
            <BookOpen className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold font-[family-name:var(--font-heading)]">汇知网</h1>
          <p className="text-sm text-muted-foreground mt-1">探索知识的无限可能</p>
        </div>

        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-4">
            <Tabs value={mode} onValueChange={(v: string) => { setMode(v as 'login' | 'register'); setError(''); setConfirmPassword('') }}>
              <TabsList className="w-full bg-secondary/50">
                <TabsTrigger value="login" className="flex-1 gap-1.5">
                  <LogIn className="w-3.5 h-3.5" />
                  登录
                </TabsTrigger>
                <TabsTrigger value="register" className="flex-1 gap-1.5">
                  <UserPlus className="w-3.5 h-3.5" />
                  注册
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username" className="text-sm font-medium">用户名</Label>
              <Input
                id="username"
                placeholder="输入用户名"
                value={username}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setUsername(e.target.value)}
                className="bg-secondary/20 border-0"
                onKeyDown={e => e.key === 'Enter' && handleSubmit()}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-medium">密码</Label>
              <Input
                id="password"
                type="password"
                placeholder="输入密码"
                value={password}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
                className="bg-secondary/20 border-0"
                onKeyDown={e => e.key === 'Enter' && handleSubmit()}
              />
            </div>

            {mode === 'register' && (
              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-sm font-medium">确认密码</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder="再次输入密码"
                  value={confirmPassword}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setConfirmPassword(e.target.value)}
                  className="bg-secondary/20 border-0"
                  onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                />
              </div>
            )}

            {error && (
              <p className="text-sm text-destructive bg-destructive/5 px-3 py-2 rounded-lg">{error}</p>
            )}

            <Button className="w-full gap-2" onClick={handleSubmit} disabled={loading}>
              {loading ? '处理中...' : (mode === 'login' ? '登录' : '注册')}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </Button>

          </CardContent>
        </Card>
      </div>
    </div>
  )
}
