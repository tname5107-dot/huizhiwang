// LearningDashboardPage — 学习仪表盘：概览 + 学习路径
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { UserProfileCard } from '@/components/agent/UserProfileCard'
import { RecommendationList } from '@/components/agent/RecommendationList'
import { LearningReminderList } from '@/components/agent/LearningReminderList'
import { LearningPathPanel } from '@/components/learning/LearningPathPanel'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { LayoutDashboard, GitBranch } from 'lucide-react'

export function LearningDashboardPage() {
  const [searchParams] = useSearchParams()
  const pathParam = searchParams.get('path')
  const [activeTab, setActiveTab] = useState<string>(pathParam ? 'paths' : 'overview')

  // If viewing a specific path, force paths tab
  const currentTab = pathParam ? 'paths' : activeTab

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold font-heading">📊 学习仪表盘</h1>
        <p className="text-sm text-muted-foreground mt-1">查看你的学习画像、个性化推荐、提醒与学习路径</p>
      </div>

      {/* Tab switcher */}
      <Tabs value={currentTab} onValueChange={setActiveTab} className="mb-6">
        <TabsList>
          <TabsTrigger value="overview" className="gap-1.5">
            <LayoutDashboard className="w-3.5 h-3.5" />
            概览
          </TabsTrigger>
          <TabsTrigger value="paths" className="gap-1.5">
            <GitBranch className="w-3.5 h-3.5" />
            学习路径
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {currentTab === 'overview' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 左栏：用户画像 */}
          <div className="lg:col-span-1">
            <UserProfileCard />
          </div>

          {/* 中栏：为你推荐 */}
          <div className="lg:col-span-1">
            <RecommendationList />
          </div>

          {/* 右栏：学习提醒 */}
          <div className="lg:col-span-1">
            <LearningReminderList />
          </div>
        </div>
      ) : (
        <div className="max-w-2xl">
          <LearningPathPanel />
        </div>
      )}
    </div>
  )
}
