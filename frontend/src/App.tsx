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
import { WorkspaceIndexPage } from './pages/workspace/workspace-index-page'
import { OrganizerProfilePage } from './pages/workspace/organizer-profile-page'
import { BankAccountsPage } from './pages/workspace/bank-accounts-page'
import { OrganizerMembersPage } from './pages/workspace/organizer-members-page'
import { OrganizerFinancePage } from './pages/workspace/organizer-finance-page'
import { WorkspaceSecurityPage } from './pages/workspace/workspace-security-page'
import { AdminOrganizersPage } from './pages/workspace/admin-organizers-page'
import { AdminEventsPage } from './pages/workspace/admin-events-page'
import { AdminPayoutsPage } from './pages/workspace/admin-payouts-page'
import { AdminRefundsPage } from './pages/workspace/admin-refunds-page'
import { SuperAdminUsersPage } from './pages/workspace/super-admin/users-page'
import { SuperAdminTransactionsPage } from './pages/workspace/super-admin/transactions-page'
import { SuperAdminPaymentsPage } from './pages/workspace/super-admin/payments-page'
import { SuperAdminPlatformFeePage } from './pages/workspace/super-admin/platform-fee-page'
import { SuperAdminReportsPage } from './pages/workspace/super-admin/reports-page'
import { SuperAdminSettingsPage } from './pages/workspace/super-admin/settings-page'
import { SuperAdminAuditLogsPage } from './pages/workspace/super-admin/audit-logs-page'
import { EventWorkspacePage } from './pages/workspace/events/events-page'
import { EventActivationPage } from './pages/workspace/events/event-activation-page'
import { SuperAdminEventActivationPage } from './pages/workspace/super-admin/event-activation-page'
import { ManagerOrdersAttendeesPage } from './pages/workspace/event-organizer/orders-attendees-page'
import { ManagerGateManagementPage } from './pages/workspace/event-organizer/gate-management-page'
import { ManagerReportsPage } from './pages/workspace/event-organizer/reports-page'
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
            <Route path="/register/organizer" element={<RegisterPage />} />
            <Route path="/kerjasama" element={<KerjasamaPage />} />
            <Route path="/daftar-organizer" element={<DaftarOrganizerPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/profile/*" element={<ProfilePage />} />
          </Route>
          <Route path="/workspace" element={<StaffWorkspaceLayout />}>
            <Route index element={<WorkspaceIndexPage />} />
            <Route path="organizer" element={<OrganizerProfilePage />} />
            <Route path="bank-accounts" element={<BankAccountsPage />} />
            <Route path="members" element={<OrganizerMembersPage />} />
            <Route path="finance" element={<OrganizerFinancePage />} />
            <Route path="my-events" element={<EventWorkspacePage />} />
            <Route path="events/:eventId/activation" element={<EventActivationPage />} />
            <Route path="activation/:paymentId" element={<EventActivationPage />} />
            <Route path="customer-orders" element={<ManagerOrdersAttendeesPage />} />
            <Route path="attendees" element={<ManagerOrdersAttendeesPage />} />
            <Route path="gate-management" element={<ManagerGateManagementPage />} />
            <Route path="sales-reports" element={<ManagerReportsPage />} />
            <Route path="financial-reports" element={<ManagerReportsPage />} />
            <Route path="settlement" element={<OrganizerFinancePage />} />
            <Route path="keamanan" element={<WorkspaceSecurityPage />} />
            <Route path="users" element={<SuperAdminUsersPage />} />
            <Route path="events" element={<AdminEventsPage />} />
            <Route path="transactions" element={<SuperAdminTransactionsPage />} />
            <Route path="payments" element={<SuperAdminPaymentsPage />} />
            <Route path="settlements" element={<AdminPayoutsPage />} />
            <Route path="refunds" element={<AdminRefundsPage />} />
            <Route path="platform-fee" element={<SuperAdminPlatformFeePage />} />
            <Route path="event-activation" element={<SuperAdminEventActivationPage />} />
            <Route path="reports" element={<SuperAdminReportsPage />} />
            <Route path="settings" element={<SuperAdminSettingsPage />} />
            <Route path="audit-logs" element={<SuperAdminAuditLogsPage />} />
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
