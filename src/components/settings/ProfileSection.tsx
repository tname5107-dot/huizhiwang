import { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useAuthStore } from '@/store/authStore'
import { Upload, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export function ProfileSection() {
  const { user, updateUser } = useAuthStore()
  const [avatar, setAvatar] = useState(user?.avatar || '')
  const [uploading, setUploading] = useState(false)
  const [username, setUsername] = useState(user?.username || '')
  const [bio, setBio] = useState(user?.bio || '')
  const [selfIntro, setSelfIntro] = useState(user?.selfIntro || '')
  const [goodAt, setGoodAt] = useState(user?.goodAt?.join(', ') || '')
  const [msg, setMsg] = useState('')

  if (!user) return null

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) { setMsg('请选择图片文件'); return }
    if (file.size > 10 * 1024 * 1024) { setMsg('图片大小不能超过 10MB'); return }
    setUploading(true)
    setMsg('')
    try {
      const fd = new FormData(); fd.append('file', file)
      const res = await fetch('/api/files/upload', { method: 'POST', body: fd, credentials: 'include' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setMsg(data.error || `上传失败 (${res.status})`)
        return
      }
      const data = await res.json()
      setAvatar(data.fileUrl)
      setMsg('头像上传成功，请点击保存')
    } catch { setMsg('网络错误，请重试') }
    finally { setUploading(false); e.target.value = '' }
  }

  const handleSave = async () => {
    setMsg('')
    const res = await fetch('/api/settings/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        avatar,
        bio,
        selfIntro,
        username,
        goodAt: goodAt.split(',').map(s => s.trim()).filter(Boolean),
      }),
    })
    if (res.ok) {
      const data = await res.json()
      updateUser(data)
      setMsg('保存成功')
    } else {
      const data = await res.json().catch(() => ({}))
      setMsg(data.error || '保存失败')
    }
  }

  return (
    <div className="mb-8">
      <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-3">个人资料</h3>
      <Card>
        <CardContent className="p-5 space-y-4">
          <div>
            <label className="text-sm font-medium">头像</label>
            <div className="flex items-center gap-4 mt-1">
              <Avatar className="h-16 w-16 ring-2 ring-border">
                <AvatarImage src={avatar} />
                <AvatarFallback className="text-lg bg-primary/10 text-primary font-medium">
                  {user.username.slice(0, 2)}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col gap-1.5">
                <label className={cn(
                  'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-border bg-background hover:bg-muted text-[0.8rem] font-medium cursor-pointer transition-colors',
                  uploading && 'opacity-50 pointer-events-none'
                )}>
                  {uploading ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />上传中...</> : <><Upload className="w-3.5 h-3.5" />选择图片</>}
                  <input type="file" accept="image/*" onChange={handleAvatarUpload} disabled={uploading} className="sr-only" />
                </label>
                <p className="text-xs text-muted-foreground">或填写下方链接</p>
              </div>
            </div>
            <Input value={avatar} onChange={e => setAvatar(e.target.value)} placeholder="头像链接 https://..." className="mt-1.5" />
          </div>
          <div>
            <label className="text-sm font-medium">用户名</label>
            <Input value={username} onChange={e => setUsername(e.target.value)} placeholder="设置你的用户名" className="mt-1" maxLength={50} />
          </div>
          <div>
            <label className="text-sm font-medium">简介</label>
            <Input value={bio} onChange={e => setBio(e.target.value)} placeholder="简短介绍自己" className="mt-1" maxLength={200} />
          </div>
          <div>
            <label className="text-sm font-medium">自我简介</label>
            <Textarea value={selfIntro} onChange={e => setSelfIntro(e.target.value)} placeholder="更详细的自我介绍..." className="mt-1" rows={3} />
          </div>
          <div>
            <label className="text-sm font-medium">擅长技能（逗号分隔）</label>
            <Input value={goodAt} onChange={e => setGoodAt(e.target.value)} placeholder="React, TypeScript, Node.js" className="mt-1" />
          </div>
          <div className="flex items-center justify-between">
            <Button onClick={handleSave}>保存</Button>
            {msg && <span className={`text-sm ${msg.includes('成功') ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>{msg}</span>}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
