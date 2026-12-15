import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { SiteLayout } from './components/site-layout'
import { EventDetailPage } from './pages/event-detail-page'
import { EventsPage } from './pages/events-page'
import { HomePage } from './pages/home-page'
import { CheckoutPage } from './pages/checkout-page'
import { OrderStatusPage } from './pages/order-status-page'
import { LoginPage } from './pages/login-page'
import { RegisterPage } from './pages/register-page'
import { KerjasamaPage } from './pages/kerjasama-page'
import { DaftarOrganizerPage } from './pages/daftar-organizer-page'
import { VerifyEmailPage } from './pages/verify-email-page'
import { ProfilePage } from './pages/profile-page'
import { StaffWorkspaceLayout } from './components/staff-workspace-layout'
import { StaffWorkspacePage } from './pages/staff-workspace-page'
import { OrganizerProfilePage } from './pages/workspace/organizer-profile-page'
import { BankAccountsPage } from './pages/workspace/bank-accounts-page'
import { OrganizerMembersPage } from './pages/workspace/organizer-members-page'
import { OrganizerFinancePage } from './pages/workspace/organizer-finance-page'
import { WorkspaceSecurityPage } from './pages/workspace/workspace-security-page'
import { AdminOrganizersPage } from './pages/workspace/admin-organizers-page'
import { AdminEventsPage } from './pages/workspace/admin-events-page'
import { AdminPayoutsPage } from './pages/workspace/admin-payouts-page'
import { AdminRefundsPage } from './pages/workspace/admin-refunds-page'
import { AuthProvider } from './features/auth/auth-context'
import './App.css'
import './styles/brand.css'
import './styles/workspace.css'

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<SiteLayout />}>
            <Route index element={<HomePage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/:slug" element={<EventDetailPage />} />
            <Route path="/checkout/:slug" element={<CheckoutPage />} />
            <Route path="/orders/:orderCode" element={<OrderStatusPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/kerjasama" element={<KerjasamaPage />} />
            <Route path="/daftar-organizer" element={<DaftarOrganizerPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/profile/*" element={<ProfilePage />} />
          </Route>
          <Route path="/workspace" element={<StaffWorkspaceLayout />}>
            <Route index element={<StaffWorkspacePage />} />
            <Route path="organizer" element={<OrganizerProfilePage />} />
            <Route path="bank-accounts" element={<BankAccountsPage />} />
            <Route path="members" element={<OrganizerMembersPage />} />
            <Route path="finance" element={<OrganizerFinancePage />} />
            <Route path="keamanan" element={<WorkspaceSecurityPage />} />
            <Route path="admin/organizers" element={<AdminOrganizersPage />} />
            <Route path="admin/events" element={<AdminEventsPage />} />
            <Route path="admin/payouts" element={<AdminPayoutsPage />} />
            <Route path="admin/refunds" element={<AdminRefundsPage />} />
          </Route>
          <Route path="/admin/checkout-pricing" element={<Navigate to="/workspace" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
