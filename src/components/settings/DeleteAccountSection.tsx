import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { useAuthStore } from '@/store/authStore'
import { AlertTriangle, Trash2 } from 'lucide-react'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'

export function DeleteAccountSection() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [msg, setMsg] = useState('')
  const [deleting, setDeleting] = useState(false)

  const handleDelete = async () => {
    setMsg('')
    if (confirm !== '确认注销') { setMsg('请输入"确认注销"'); return }
    if (!password) { setMsg('请输入密码'); return }
    setDeleting(true)
    try {
      const res = await fetch('/api/settings/delete-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      if (res.ok) {
        useAuthStore.getState().logout()
        navigate('/', { replace: true })
      } else {
        const data = await res.json().catch(() => ({}))
        setMsg(data.error || '注销失败')
      }
    } catch {
      setMsg('网络错误')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="mb-8">
      <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-3">账号注销</h3>
      <Card className="border-destructive/30">
        <CardContent className="p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-destructive">注销账号是不可逆操作</p>
              <p className="text-sm text-muted-foreground mt-1">
                注销后，你的个人资料将被清除，但你发布的内容会保留并以"用户已注销"显示。
                你将无法使用同一邮箱重新注册。
              </p>
              <Button variant="destructive" size="sm" className="mt-3 gap-1.5" onClick={() => setOpen(true)}>
                <Trash2 className="w-3.5 h-3.5" />注销账号
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-heading">确认注销账号</DialogTitle>
            <DialogDescription>
              此操作不可撤销。请输入密码确认，并在下方输入"确认注销"。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <PasswordInput value={password} onChange={e => setPassword(e.target.value)} placeholder="输入密码" />
            <Input value={confirm} onChange={e => setConfirm(e.target.value)} placeholder='输入"确认注销"' />
            {msg && <p className="text-sm text-destructive">{msg}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setOpen(false); setMsg(''); setPassword(''); setConfirm('') }}>
              取消
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? '注销中...' : '确认注销'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
