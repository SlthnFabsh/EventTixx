import { useAuth } from '../../features/auth/auth-hook'
import { StaffWorkspacePage } from '../staff-workspace-page'
import { SuperAdminDashboardPage } from './super-admin/dashboard-page'
import { EventOrganizerDashboardPage } from './event-organizer/dashboard-page'

export function WorkspaceIndexPage() {
  const { user } = useAuth()
  if (user?.role === 'SUPER_ADMIN') {
    return <SuperAdminDashboardPage />
  }
  if (user?.role === 'EVENT_ORGANIZER') {
    return <EventOrganizerDashboardPage />
  }
  return <StaffWorkspacePage />
}
