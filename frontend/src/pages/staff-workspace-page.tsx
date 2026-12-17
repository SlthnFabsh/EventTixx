import { useEffect, useState } from 'react'
import { getErrorMessage } from '../api/client'
import { useAuth } from '../features/auth/auth-hook'
import { hasPermission } from '../features/auth/auth-session'
import { EventWorkspacePage } from './workspace/events/events-page'
import { EventOrganizerWorkspace } from './workspace/staff/event-organizer-workspace'
import { GateWorkspace } from './workspace/staff/gate-workspace'
import {
  getData,
  getEventCategories,
  type AdminData,
  type AdminDashboard,
  type AuditLog,
  type EmailLog,
  type GateEvent,
  type GateOfficer,
  type GateStats,
  type ManagedEvent,
  type ManagedOrder,
  type ManagedRole,
  type ManagedUser,
  type ManagedVoucher,
  type ManagerData,
  type PageResult,
  type Permission,
  type ScanResult,
  wsPageClass,
} from './workspace/staff/shared'
import { SuperAdminWorkspace } from './workspace/staff/super-admin-workspace'

export function StaffWorkspacePage() {
  const { user } = useAuth()
  const [adminData, setAdminData] = useState<AdminData | null>(null)
  const [managerData, setManagerData] = useState<ManagerData | null>(null)
  const [gateEvents, setGateEvents] = useState<GateEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null)
  const [roleDrafts, setRoleDrafts] = useState<Record<number, string[]>>({})
  const [selectedEventId, setSelectedEventId] = useState('')
  const [gateStats, setGateStats] = useState<GateStats | null>(null)
  const [scanResult, setScanResult] = useState<ScanResult | null>(null)
  const [notice, setNotice] = useState('')

  const reload = () => {
    setLoading(true)
    setError('')
    setReloadKey((key) => key + 1)
  }

  useEffect(() => {
    if (!user) return
    let active = true
    const load = async () => {
      try {
        if (user.role === 'SUPER_ADMIN') {
          const [dashboard, users, roles, permissions, orders, emailLogs, auditLogs, events, vouchers, gateOfficers] = await Promise.all([
            hasPermission(user, 'report.view_all') ? getData<AdminDashboard>('/admin/dashboard') : null,
            hasPermission(user, 'user.manage') ? getData<PageResult<ManagedUser>>('/admin/users?page=1&limit=10') : null,
            hasPermission(user, 'role.manage') && hasPermission(user, 'permission.manage') ? getData<ManagedRole[]>('/admin/roles') : null,
            hasPermission(user, 'permission.manage') ? getData<Permission[]>('/admin/permissions') : null,
            hasPermission(user, 'order.view_all') ? getData<PageResult<ManagedOrder>>('/admin/orders?page=1&limit=8') : null,
            hasPermission(user, 'report.view_all') ? getData<PageResult<EmailLog>>('/admin/email-logs?page=1&limit=5') : null,
            hasPermission(user, 'audit_log.view') ? getData<PageResult<AuditLog>>('/admin/audit-logs?page=1&limit=5') : null,
            hasPermission(user, 'event.create') ? getData<ManagedEvent[]>('/manage/events') : null,
            hasPermission(user, 'voucher.manage') ? getData<PageResult<ManagedVoucher>>('/manage/vouchers?page=1&limit=20') : null,
            hasPermission(user, 'event.update') ? getData<GateOfficer[]>('/manage/gate-officers') : null,
          ])
          const categories = events && hasPermission(user, 'ticket_category.manage')
            ? await getEventCategories(events)
            : {}
          if (active) {
            setAdminData({ dashboard, users, roles, permissions, orders, emailLogs, auditLogs })
            setManagerData({ events, vouchers, categories, gateOfficers })
            setSelectedRoleId((current) => current ?? roles?.[0]?.id ?? null)
            setRoleDrafts(Object.fromEntries((roles ?? []).map((role) => [
              role.id,
              role.permissions.map(({ permission }) => permission.code),
            ])))
          }
        } else if (user.role === 'EVENT_ORGANIZER') {
          if (active) setLoading(false)
        } else if (user.role === 'GATE_OFFICER') {
          const events = await getData<GateEvent[]>('/gate/events')
          if (active) {
            setGateEvents(events)
            setSelectedEventId((current) => current || events[0]?.id || '')
          }
        }
      } catch (cause) {
        if (active) setError(getErrorMessage(cause))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [user, reloadKey])

  useEffect(() => {
    if (user?.role !== 'GATE_OFFICER' || !hasPermission(user, 'ticket.scan') || !selectedEventId) {
      return
    }
    let active = true
    getData<GateStats>(`/gate/events/${selectedEventId}/stats`)
      .then((stats) => {
        if (active) setGateStats(stats)
      })
      .catch((cause: unknown) => {
        if (active) setError(getErrorMessage(cause))
      })
    return () => {
      active = false
    }
  }, [selectedEventId, user, reloadKey])

  if (!user) return null

  return (
    <div className={wsPageClass}>
      {user.role === 'SUPER_ADMIN' && (
        <>
          <SuperAdminWorkspace
            data={adminData}
            loading={loading}
            error={error}
            notice={notice}
            setNotice={setNotice}
            selectedRoleId={selectedRoleId}
            setSelectedRoleId={setSelectedRoleId}
            roleDrafts={roleDrafts}
            setRoleDrafts={setRoleDrafts}
            onReload={reload}
          />
          {managerData && (
            <EventOrganizerWorkspace
              data={managerData}
              loading={loading}
              error={error}
              onReload={reload}
            />
          )}
        </>
      )}
      {user.role === 'EVENT_ORGANIZER' && <EventWorkspacePage />}
      {user.role === 'GATE_OFFICER' && (
        <GateWorkspace
          events={gateEvents}
          selectedEventId={selectedEventId}
          setSelectedEventId={setSelectedEventId}
          stats={gateStats}
          setGateStats={setGateStats}
          scanResult={scanResult}
          setScanResult={setScanResult}
          loading={loading}
          error={error}
          onReload={reload}
        />
      )}
    </div>
  )
}
