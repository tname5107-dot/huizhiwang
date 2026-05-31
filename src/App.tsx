import { Routes, Route } from 'react-router-dom'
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
import { LoginPage } from '@/pages/LoginPage'
import { AdminProtectedLayout } from '@/components/layout/AdminProtectedLayout'
import { ReviewQueuePage } from '@/pages/admin/ReviewQueuePage'
import { KeywordsPage } from '@/pages/admin/KeywordsPage'
import { ForbiddenItemsPage } from '@/pages/admin/ForbiddenItemsPage'

export default function App() {
  return (
    <ErrorBoundary>
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/zhizhiwu" element={<ZhiZhiWuPage />} />
        <Route path="/zhizhiwu/:id" element={<KnowledgeDetailPage />} />
        <Route path="/community" element={<CommunityPage />} />
        <Route path="/community/:id" element={<CommunityDetailPage />} />
        <Route path="/collaboration" element={<CollaborationPage />} />
        <Route path="/collaboration/:id" element={<CollaborationDetailPage />} />
        <Route path="/news" element={<NewsPage />} />
        <Route path="/news/:id" element={<NewsDetailPage />} />
        <Route path="/upload" element={<UploadPage />} />
        <Route path="/upload/community" element={<UploadPage />} />
        <Route path="/upload/news" element={<UploadPage />} />
        <Route path="/upload/collaboration" element={<UploadPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/messages/:userId" element={<ChatPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/profile/reports" element={<ReportHistoryPage />} />
        <Route path="/admin" element={<AdminProtectedLayout />}>
          <Route index element={<ReviewQueuePage />} />
          <Route path="review" element={<ReviewQueuePage />} />
          <Route path="keywords" element={<KeywordsPage />} />
          <Route path="forbidden-items" element={<ForbiddenItemsPage />} />
        </Route>
      </Route>
      <Route path="/login" element={<LoginPage />} />
    </Routes>
    </ErrorBoundary>
  )
}
