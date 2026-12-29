import { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { PhoneInput } from '@/components/ui/phone-input'
import { useAuthStore } from '@/store/authStore'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'

export function AccountSecuritySection() {
  const { user, updateUser } = useAuthStore()
  const [email, setEmail] = useState(user?.email || '')
  const [emailMsg, setEmailMsg] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [passwordMsg, setPasswordMsg] = useState('')
  const [hasPassword, setHasPassword] = useState(user?.needPassword === false)
  const [phoneDialogOpen, setPhoneDialogOpen] = useState(false)
  const [newCountryCode, setNewCountryCode] = useState('+86')
  const [newPhone, setNewPhone] = useState('')
  const [newPhoneCode, setNewPhoneCode] = useState('')
  const [phoneMsg, setPhoneMsg] = useState('')

  if (!user) return null

  function maskPhone(phone?: string, code?: string): string {
    if (!phone) return '未绑定'
    return `${code || ''} ${phone.slice(0, 3)}****${phone.slice(-4)}`
  }

  const handleBindEmail = async () => {
    setEmailMsg('')
    if (!email.includes('@')) { setEmailMsg('请输入有效邮箱'); return }
    const res = await fetch('/api/settings/email', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    })
    if (res.ok) {
      const data = await res.json()
      updateUser({ email: data.email, emailVerified: data.emailVerified })
      setEmailMsg('验证邮件已发送，请检查邮箱')
    } else {
      const data = await res.json().catch(() => ({}))
      setEmailMsg(data.error || '绑定失败')
    }
  }

  const handleResendVerify = async () => {
    setEmailMsg('')
    const res = await fetch('/api/settings/email/verify', { method: 'POST' })
    if (res.ok) {
      setEmailMsg('验证邮件已重新发送')
    } else {
      const data = await res.json().catch(() => ({}))
      setEmailMsg(data.error || '发送失败')
    }
  }

  const handleChangePassword = async () => {
    setPasswordMsg('')
    if (!currentPassword || !newPassword) { setPasswordMsg('请填写所有字段'); return }
    const res = await fetch('/api/settings/password', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    })
    if (res.ok) {
      setPasswordMsg('密码修改成功')
      setCurrentPassword('')
      setNewPassword('')
    } else {
      const data = await res.json().catch(() => ({}))
      setPasswordMsg(data.error || '修改失败')
    }
  }

  const handleSetPassword = async () => {
    if (!newPassword) { setPasswordMsg('请输入密码'); return }
    const res = await fetch('/api/auth/set-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: newPassword }),
    })
    if (res.ok) {
      setPasswordMsg('密码设置成功')
      setHasPassword(true)
      setNewPassword('')
    } else {
      const data = await res.json().catch(() => ({}))
      setPasswordMsg(data.error || '设置失败')
    }
  }

  const handleChangePhone = async () => {
    setPhoneMsg('')
    if (!newPhone || !newPhoneCode) { setPhoneMsg('请输入手机号和验证码'); return }
    const res = await fetch('/api/settings/phone', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: newPhone, countryCode: newCountryCode, code: newPhoneCode }),
    })
    if (res.ok) {
      const data = await res.json()
      updateUser({ phone: data.phone, countryCode: data.countryCode })
      setPhoneDialogOpen(false)
      setNewPhone(''); setNewPhoneCode('')
    } else {
      const data = await res.json().catch(() => ({}))
      setPhoneMsg(data.error || '更换失败')
    }
  }

  return (
    <div className="mb-8">
      <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-3">账号安全</h3>
      <Card>
        <CardContent className="p-0 divide-y divide-border">
          <div className="p-4 flex items-center justify-between flex-wrap gap-2">
            <div>
              <span className="font-medium">邮箱</span>
              <p className="text-xs text-muted-foreground mt-0.5">
                {user.emailVerified ? '已验证' : user.email ? '未验证' : '未绑定'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Input value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" className="w-48 text-sm" />
              <Button size="sm" variant="outline" onClick={handleBindEmail}>绑定</Button>
              {user.email && !user.emailVerified && (
                <Button size="sm" variant="ghost" onClick={handleResendVerify}>重发验证</Button>
              )}
            </div>
          </div>
          {emailMsg && <div className="px-4 py-2 text-xs text-muted-foreground bg-secondary/30">{emailMsg}</div>}

          <div className="p-4 flex items-center justify-between flex-wrap gap-2">
            <div>
              <span className="font-medium">手机号</span>
              <p className="text-xs text-muted-foreground mt-0.5">{maskPhone(user.phone, user.countryCode)}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setPhoneDialogOpen(true)}>
              {user.phone ? '更换' : '绑定'}
            </Button>
          </div>

          {hasPassword ? (
            <div className="p-4">
              <div className="font-medium mb-2">修改密码</div>
              <div className="space-y-2">
                <PasswordInput value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} placeholder="当前密码" />
                <PasswordInput value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="新密码（至少8位）" />
              </div>
              <div className="flex items-center justify-between mt-3">
                <Button size="sm" onClick={handleChangePassword}>修改密码</Button>
                {passwordMsg && <span className={`text-sm ${passwordMsg.includes('成功') ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>{passwordMsg}</span>}
              </div>
            </div>
          ) : (
            <div className="p-4">
              <div className="font-medium mb-2">设置密码</div>
              <p className="text-xs text-muted-foreground mb-2">你尚未设置密码，设置后可使用密码登录</p>
              <div className="space-y-2">
                <PasswordInput value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="新密码（至少8位）" />
              </div>
              <div className="flex items-center justify-between mt-3">
                <Button size="sm" onClick={handleSetPassword}>设置密码</Button>
                {passwordMsg && <span className={`text-sm ${passwordMsg.includes('成功') ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>{passwordMsg}</span>}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={phoneDialogOpen} onOpenChange={setPhoneDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-heading">{user.phone ? '更换手机号' : '绑定手机号'}</DialogTitle>
            <DialogDescription>输入新手机号和验证码</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <PhoneInput
              countryCode={newCountryCode}
              onCountryCodeChange={setNewCountryCode}
              phone={newPhone}
              onPhoneChange={setNewPhone}
              placeholder="新手机号"
            />
            <div className="flex gap-2">
              <Input value={newPhoneCode} onChange={e => setNewPhoneCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="验证码" maxLength={6} />
              <Button variant="outline" size="sm" onClick={async () => {
                if (!newPhone) return
                const res = await fetch('/api/auth/send-code', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ phone: newPhone, countryCode: newCountryCode }),
                })
                const data = await res.json()
                if (data.code) setPhoneMsg(`验证码: ${data.code}`)
              }}>获取验证码</Button>
            </div>
            {phoneMsg && <p className="text-sm text-muted-foreground">{phoneMsg}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setPhoneDialogOpen(false); setPhoneMsg('') }}>取消</Button>
            <Button onClick={handleChangePhone}>确认</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
