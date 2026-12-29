import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/store/authStore'
import { ArrowLeft } from 'lucide-react'
import { ProfileSection } from '@/components/settings/ProfileSection'
import { AccountSecuritySection } from '@/components/settings/AccountSecuritySection'
import { BlockMuteSection } from '@/components/settings/BlockMuteSection'
import { DeleteAccountSection } from '@/components/settings/DeleteAccountSection'

export function SettingsPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()

  useEffect(() => {
    if (!user) navigate('/login')
  }, [user, navigate])

  if (!user) return null

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Button variant="ghost" size="icon" onClick={() => navigate('/profile')}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-2xl font-bold font-heading">设置</h1>
      </div>

      <ProfileSection />
      <AccountSecuritySection />
      <BlockMuteSection />
      <DeleteAccountSection />
    </div>
  )
}
