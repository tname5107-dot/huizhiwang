import { type ReactNode } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { ErrorBoundary } from '@/components/layout/ErrorBoundary'
import { HomePage } from '@/pages/HomePage'
import { ZhiZhiWuPage } from '@/pages/ZhiZhiWuPage'
import { KnowledgeDetailPage } from '@/pages/KnowledgeDetailPage'
import { CommunityPage } from '@/pages/CommunityPage'
import { CommunityDetailPage } from '@/pages/CommunityDetailPage'
import { CollaborationPage } from '@/pages/CollaborationPage'
import { CollaborationDetailPage } from '@/pages/CollaborationDetailPage'
import { NewsPage } from '@/pages/NewsPage'
import { NewsDetailPage } from '@/pages/NewsDetailPage'
import { UploadPage } from '@/pages/UploadPage'
import { ProfilePage } from '@/pages/ProfilePage'
import { MessagesPage } from '@/pages/MessagesPage'
import { ChatPage } from '@/pages/ChatPage'
import { NotificationsPage } from '@/pages/NotificationsPage'
import { SearchPage } from '@/pages/SearchPage'
import { ReportHistoryPage } from '@/pages/ReportHistoryPage'
import { AnalyticsTracker } from '@/components/AnalyticsTracker'
import { UserProfilePage } from '@/pages/UserProfilePage'
import { SettingsPage } from '@/pages/SettingsPage'
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage'
import { ResetPasswordPage } from '@/pages/ResetPasswordPage'
import { FriendsPage } from '@/pages/FriendsPage'
import { ColumnPage } from '@/pages/ColumnPage'
import { ColumnDetailPage } from '@/pages/ColumnDetailPage'
import { LoginPage } from '@/pages/LoginPage'
import { AIQAPage } from '@/pages/AIQAPage'
import { AIColumnPage } from '@/pages/AIColumnPage'
import { LearningDashboardPage } from '@/pages/LearningDashboardPage'
import LearningPlannerPage from '@/pages/LearningPlannerPage'
import WritingAssistantPage from '@/pages/WritingAssistantPage'
import { AdminProtectedLayout } from '@/components/layout/AdminProtectedLayout'
import { ReviewQueuePage } from '@/pages/admin/ReviewQueuePage'
import { KeywordsPage } from '@/pages/admin/KeywordsPage'
import { ForbiddenItemsPage } from '@/pages/admin/ForbiddenItemsPage'
import { AnnouncementsPage } from '@/pages/admin/AnnouncementsPage'
import { ColumnManagePage } from '@/pages/admin/ColumnManagePage'
import { FiguresPage } from '@/pages/FiguresPage'
import { FigureDetailPage } from '@/pages/FigureDetailPage'
import { FiguresManagePage } from '@/pages/admin/FiguresManagePage'
import { AnalyticsPage } from '@/pages/admin/AnalyticsPage'
import { PdfReaderPage } from '@/pages/PdfReaderPage'
import { StreakPage } from '@/pages/StreakPage'
import { LearnPage } from '@/pages/LearnPage'
import { MaterialsPage } from '@/pages/MaterialsPage'

function PageErrorBoundary({ children }: { children: ReactNode }) {
  return <ErrorBoundary>{children}</ErrorBoundary>
}

export default function App() {
  return (
    <ErrorBoundary>
    <AnalyticsTracker />
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<PageErrorBoundary><HomePage /></PageErrorBoundary>} />
        <Route path="/zhizhiwu" element={<PageErrorBoundary><ZhiZhiWuPage /></PageErrorBoundary>} />
        <Route path="/zhizhiwu/:id" element={<PageErrorBoundary><KnowledgeDetailPage /></PageErrorBoundary>} />
        <Route path="/community" element={<PageErrorBoundary><CommunityPage /></PageErrorBoundary>} />
        <Route path="/community/:id" element={<PageErrorBoundary><CommunityDetailPage /></PageErrorBoundary>} />
        <Route path="/collaboration" element={<PageErrorBoundary><CollaborationPage /></PageErrorBoundary>} />
        <Route path="/collaboration/:id" element={<PageErrorBoundary><CollaborationDetailPage /></PageErrorBoundary>} />
        <Route path="/news" element={<PageErrorBoundary><NewsPage /></PageErrorBoundary>} />
        <Route path="/news/:id" element={<PageErrorBoundary><NewsDetailPage /></PageErrorBoundary>} />
        <Route path="/upload" element={<PageErrorBoundary><UploadPage /></PageErrorBoundary>} />
        <Route path="/upload/community" element={<PageErrorBoundary><UploadPage /></PageErrorBoundary>} />
        <Route path="/upload/news" element={<PageErrorBoundary><UploadPage /></PageErrorBoundary>} />
        <Route path="/upload/collaboration" element={<PageErrorBoundary><UploadPage /></PageErrorBoundary>} />
        <Route path="/profile" element={<PageErrorBoundary><ProfilePage /></PageErrorBoundary>} />
        <Route path="/messages" element={<PageErrorBoundary><MessagesPage /></PageErrorBoundary>} />
        <Route path="/messages/:userId" element={<PageErrorBoundary><ChatPage /></PageErrorBoundary>} />
        <Route path="/friends" element={<PageErrorBoundary><FriendsPage /></PageErrorBoundary>} />
        <Route path="/column" element={<PageErrorBoundary><ColumnPage /></PageErrorBoundary>} />
        <Route path="/column/:id" element={<PageErrorBoundary><ColumnDetailPage /></PageErrorBoundary>} />
        <Route path="/notifications" element={<PageErrorBoundary><NotificationsPage /></PageErrorBoundary>} />
        <Route path="/search" element={<PageErrorBoundary><SearchPage /></PageErrorBoundary>} />
        <Route path="/ai-qa" element={<PageErrorBoundary><AIQAPage /></PageErrorBoundary>} />
        <Route path="/learning-dashboard" element={<PageErrorBoundary><LearningDashboardPage /></PageErrorBoundary>} />
        <Route path="/writing-assistant" element={<PageErrorBoundary><WritingAssistantPage /></PageErrorBoundary>} />
<Route path="/learning-planner" element={<PageErrorBoundary><LearningPlannerPage /></PageErrorBoundary>} />
        <Route path="/figures" element={<PageErrorBoundary><FiguresPage /></PageErrorBoundary>} />
        <Route path="/figures/:id" element={<PageErrorBoundary><FigureDetailPage /></PageErrorBoundary>} />
        <Route path="/reader" element={<PageErrorBoundary><PdfReaderPage /></PageErrorBoundary>} />
        <Route path="/streak" element={<PageErrorBoundary><StreakPage /></PageErrorBoundary>} />
        <Route path="/learn" element={<PageErrorBoundary><LearnPage /></PageErrorBoundary>} />
        <Route path="/materials" element={<PageErrorBoundary><MaterialsPage /></PageErrorBoundary>} />
        {/* 旧验收地址保留跳转，指向正式学习台 */}
        <Route path="/dev/chem-demo" element={<Navigate to="/learn" replace />} />
        <Route path="/ai-column" element={<PageErrorBoundary><AIColumnPage /></PageErrorBoundary>} />
        <Route path="/profile/reports" element={<PageErrorBoundary><ReportHistoryPage /></PageErrorBoundary>} />
        <Route path="/users/:id" element={<PageErrorBoundary><UserProfilePage /></PageErrorBoundary>} />
        <Route path="/settings" element={<PageErrorBoundary><SettingsPage /></PageErrorBoundary>} />
        <Route path="/admin" element={<AdminProtectedLayout />}>
          <Route index element={<PageErrorBoundary><AnalyticsPage /></PageErrorBoundary>} />
          <Route path="analytics" element={<PageErrorBoundary><AnalyticsPage /></PageErrorBoundary>} />
          <Route path="review" element={<PageErrorBoundary><ReviewQueuePage /></PageErrorBoundary>} />
          <Route path="keywords" element={<PageErrorBoundary><KeywordsPage /></PageErrorBoundary>} />
          <Route path="forbidden-items" element={<PageErrorBoundary><ForbiddenItemsPage /></PageErrorBoundary>} />
          <Route path="announcements" element={<PageErrorBoundary><AnnouncementsPage /></PageErrorBoundary>} />
          <Route path="column" element={<PageErrorBoundary><ColumnManagePage /></PageErrorBoundary>} />
          <Route path="figures" element={<PageErrorBoundary><FiguresManagePage /></PageErrorBoundary>} />
        </Route>
      </Route>
      <Route path="/login" element={<PageErrorBoundary><LoginPage /></PageErrorBoundary>} />
      <Route path="/forgot-password" element={<PageErrorBoundary><ForgotPasswordPage /></PageErrorBoundary>} />
      <Route path="/reset-password" element={<PageErrorBoundary><ResetPasswordPage /></PageErrorBoundary>} />
    </Routes>
    </ErrorBoundary>
  )
}
