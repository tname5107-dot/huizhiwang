import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useAuthStore } from '@/store/authStore'
import { cn } from '@/lib/utils'
import { Upload, Loader2 } from 'lucide-react'

interface Props {
  open: boolean
  onClose: () => void
}

export function EditProfileDialog({ open, onClose }: Props) {
  const { user, updateUser } = useAuthStore()
  const [bio, setBio] = useState(user?.bio || '')
  const [selfIntro, setSelfIntro] = useState(user?.selfIntro || '')
  const [goodAt, setGoodAt] = useState(user?.goodAt?.join('，') || '')
  const [avatar, setAvatar] = useState(user?.avatar || '')
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  if (!user) return null

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setBio(user.bio || '')
      setSelfIntro(user.selfIntro || '')
      setGoodAt(user.goodAt?.join('，') || '')
      setAvatar(user.avatar || '')
      setError('')
      onClose()
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validate file type
    if (!file.type.startsWith('image/')) {
      setError('请选择图片文件（PNG、JPEG、GIF、WebP）')
      return
    }
    // Validate size (10MB max)
    if (file.size > 10 * 1024 * 1024) {
      setError('图片大小不能超过 10MB')
      return
    }

    setUploading(true)
    setError('')
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch('/api/files/upload', { method: 'POST', body: formData, credentials: 'include' })
      if (!res.ok) {
        if (res.status === 401) { setError('登录已过期，请重新登录'); return }
        if (res.status === 413) { setError('图片过大，请压缩后重试'); return }
        const data = await res.json().catch(() => ({}))
        setError(data.error || `上传失败 (${res.status})`)
        return
      }
      const data = await res.json()
      setAvatar(data.fileUrl)
    } catch {
      setError('网络错误，请检查网络后重试')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handleSave = async () => {
    if (saving) return
    setSaving(true)
    setError('')
    try {
      const body: Record<string, unknown> = {}
      if (bio !== (user.bio || '')) body.bio = bio
      if (selfIntro !== (user.selfIntro || '')) body.selfIntro = selfIntro
      if (avatar !== (user.avatar || '')) body.avatar = avatar
      const goodAtArr = goodAt.split(/[,，]/).map(s => s.trim()).filter(Boolean)
      const currentGoodAt = user.goodAt || []
      if (JSON.stringify(goodAtArr) !== JSON.stringify(currentGoodAt)) body.goodAt = goodAtArr

      if (Object.keys(body).length === 0) { onClose(); return }

      const res = await fetch(`/api/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const data = await res.json()
        setError(data.error || '保存失败')
        return
      }
      const updated = await res.json()
      updateUser(updated)
      onClose()
    } catch {
      setError('网络错误，请稍后重试')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>编辑资料</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {/* Avatar upload */}
          <div className="space-y-1.5">
            <Label>头像</Label>
            <div className="flex items-center gap-4">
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
                  {uploading ? (
                    <><Loader2 className="w-3.5 h-3.5 animate-spin" />上传中...</>
                  ) : (
                    <><Upload className="w-3.5 h-3.5" />选择图片</>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    disabled={uploading}
                    className="sr-only"
                  />
                </label>
                <p className="text-[11px] text-muted-foreground">或填写下方链接</p>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="avatar">头像链接</Label>
            <Input
              id="avatar"
              value={avatar}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAvatar(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bio">简介</Label>
            <Input
              id="bio"
              value={bio}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setBio(e.target.value.slice(0, 200))}
              placeholder="一句话介绍自己"
              maxLength={200}
            />
            <p className="text-xs text-muted-foreground text-right">{bio.length}/200</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="selfIntro">自我介绍</Label>
            <Textarea
              id="selfIntro"
              value={selfIntro}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setSelfIntro(e.target.value)}
              placeholder="详细介绍一下自己..."
              rows={4}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="goodAt">擅长领域</Label>
            <Input
              id="goodAt"
              value={goodAt}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setGoodAt(e.target.value)}
              placeholder="用逗号分隔，如：数学、物理、编程"
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>取消</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? '保存中...' : '保存'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
