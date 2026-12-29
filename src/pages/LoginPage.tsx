import { useState } from 'react'
import { useNavigate, Link, useSearchParams } from 'react-router-dom'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAuthStore } from '@/store/authStore'
import { PhoneInput } from '@/components/ui/phone-input'
import { PageBackground } from '@/components/decorative/PageBackground'
import { ArrowRight, LogIn, UserPlus, Shield } from 'lucide-react'

export function LoginPage() {
  const [searchParams] = useSearchParams()
  const isAdmin = searchParams.get('admin') === '1'

  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [countryCode, setCountryCode] = useState('+86')
  const [phone, setPhone] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [showPasswordSetup, setShowPasswordSetup] = useState(false)
  const [setupPassword, setSetupPassword] = useState('')
  const [setupConfirm, setSetupConfirm] = useState('')
  const { login } = useAuthStore()
  const navigate = useNavigate()

  const handleLogin = async () => {
    if (isAdmin) {
      if (!username || !password) { setError('请输入用户名和密码'); return }
    } else {
      if (!phone || !password) { setError('请输入手机号和密码'); return }
    }
    setLoading(true)
    setError('')
    try {
      const body = isAdmin
        ? { username, password }
        : { phone, countryCode, password }
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (res.ok) {
        login(data.user)
        navigate('/')
      } else {
        setError(data.error || '登录失败')
      }
    } catch {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async () => {
    if (!phone) { setError('请输入手机号'); return }
    // TODO: re-enable SMS verification when SMS service is integrated
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, countryCode }),
      })
      const data = await res.json()
      if (res.ok) {
        login(data.user)
        if (data.needPassword) {
          setShowPasswordSetup(true)
        } else {
          navigate('/')
        }
      } else {
        setError(data.error || '注册失败')
      }
    } catch {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = () => {
    if (mode === 'login') handleLogin()
    else handleRegister()
  }

  const handleSetupPassword = async () => {
    if (!setupPassword || setupPassword.length < 8) { setError('密码至少8位'); return }
    if (setupPassword !== setupConfirm) { setError('两次密码不一致'); return }
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/auth/set-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: setupPassword }),
      })
      if (res.ok) {
        setShowPasswordSetup(false)
        navigate('/')
      } else {
        const data = await res.json().catch(() => ({}))
        setError(data.error || '设置失败')
      }
    } catch {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }

  const handleSkipPassword = () => {
    setShowPasswordSetup(false)
    navigate('/')
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 relative overflow-hidden">
      <PageBackground />
      <div className="absolute top-10 left-[10%] w-80 h-80 bg-primary/8 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-10 right-[10%] w-96 h-96 bg-foreground/6 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute top-8 right-8 opacity-50 hidden sm:block">
        <span className="tech-tag">汇</span>
      </div>

      <div className="relative w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-xl bg-primary text-primary-foreground mb-4 shadow-[0_4px_20px_var(--shadow-primary)] font-heading text-2xl font-bold">
            汇
          </div>
          <h1 className="text-2xl font-bold font-heading">
            汇知网
            {isAdmin && <span className="text-sm font-normal text-muted-foreground ml-2">管理员登录</span>}
          </h1>
          <p className="text-sm text-muted-foreground/85 mt-1">
            {isAdmin ? '后台管理入口' : '探索知识的无限可能'}
          </p>
        </div>

        <Card>
          {isAdmin ? (
            <CardHeader className="pb-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Shield className="w-4 h-4" />
                管理员验证
              </div>
            </CardHeader>
          ) : (
            <CardHeader className="pb-4">
              <Tabs value={mode} onValueChange={(v: string) => { setMode(v as 'login' | 'register'); setError(''); setSuccessMsg('') }}>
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
          )}
          <CardContent className="space-y-4">
            {isAdmin ? (
              <div className="space-y-2">
                <label className="text-sm font-medium">管理员用户名</label>
                <Input
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  placeholder="输入管理员用户名"
                  className="bg-secondary/20 border-0"
                />
              </div>
            ) : (
              <div className="space-y-2">
                <label className="text-sm font-medium">手机号</label>
                <PhoneInput
                  countryCode={countryCode}
                  onCountryCodeChange={setCountryCode}
                  phone={phone}
                  onPhoneChange={setPhone}
                  placeholder="输入手机号"
                />
              </div>
            )}

            {(mode === 'login' || isAdmin) && (
              <div className="space-y-2">
                <label className="text-sm font-medium">密码</label>
                <PasswordInput
                  placeholder="输入密码"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="bg-secondary/20 border-0"
                  onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                />
                {!isAdmin && (
                  <div className="flex justify-end">
                    <Link to="/forgot-password" className="text-xs text-muted-foreground hover:text-primary">
                      忘记密码？
                    </Link>
                  </div>
                )}
              </div>
            )}

            {error && (
              <p className="text-sm text-destructive bg-destructive/5 px-3 py-2 rounded-lg">{error}</p>
            )}
            {successMsg && (
              <p className="text-sm text-[#00FF88] bg-[#00FF88]/[0.06] px-3 py-2 rounded-lg">{successMsg}</p>
            )}

            <Button variant={isAdmin ? 'default' : 'vermilion'} className="w-full gap-2" onClick={handleSubmit} disabled={loading}>
              {loading ? '处理中...' : isAdmin ? '管理员登录' : (mode === 'login' ? '登录' : '注册')}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </Button>
          </CardContent>
        </Card>

        {/* Password Setup Dialog (after registration) */}
        <Dialog open={showPasswordSetup} onOpenChange={() => {}}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="font-heading">设置密码（可选）</DialogTitle>
              <DialogDescription>
                设置密码后可使用密码登录。现在不设也可以，后续可在设置页面设置。
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <PasswordInput
                value={setupPassword}
                onChange={e => setSetupPassword(e.target.value)}
                placeholder="新密码（至少8位）"
              />
              <PasswordInput
                value={setupConfirm}
                onChange={e => setSetupConfirm(e.target.value)}
                placeholder="确认密码"
              />
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={handleSkipPassword}>跳过</Button>
              <Button onClick={handleSetupPassword} disabled={loading}>
                {loading ? '设置中...' : '设置密码'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
