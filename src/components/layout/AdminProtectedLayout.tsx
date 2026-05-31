import { Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { AdminLayout } from '@/pages/admin/AdminLayout'

export function AdminProtectedLayout() {
  const { user } = useAuthStore()

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (user.role !== 'admin') {
    return (
      <div className="max-w-md mx-auto py-20 text-center">
        <h2 className="text-xl font-semibold mb-2">需要管理员权限</h2>
        <p className="text-sm text-muted-foreground">你没有权限访问此页面</p>
      </div>
    )
  }

  return <AdminLayout />
}
