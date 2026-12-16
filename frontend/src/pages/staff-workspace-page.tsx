import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { apiClient, getErrorMessage, resolveAssetUrl, type ApiResponse } from '../api/client'
import { useAuth } from '../features/auth/auth-hook'
import { hasPermission } from '../features/auth/auth-session'

type PageResult<T> = {
  items: T[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
}

type AdminDashboard = {
  totalRevenue: number
  orderCounts: Record<string, number>
  ticketsSold: number
  topEvents: { eventId: string; title: string; ticketsSold: number }[]
  revenueTrend: { date: string; revenue: number; orders: number }[]
}

type ManagedUser = {
  id: string
  name: string
  email: string
  phone: string | null
  role: string
  status: string
  createdAt: string
}

type RolePermission = { permission: { code: string; description: string | null } }
type ManagedRole = {
  id: number
  name: string
  description: string | null
  permissions: RolePermission[]
  _count: { users: number }
}
type Permission = { id: number; code: string; description: string | null }

type ManagedOrder = {
  id: string
  orderCode: string
  buyerName: string
  buyerEmail: string
  totalAmount: number
  status: string
  createdAt: string
  event: { id: string; title: string }
  payments: { paymentType: string | null; status: string; grossAmount: number }[]
}

type EmailLog = {
  id: string
  toEmail: string
  subject: string
  type: string
  status: string
  lastError: string | null
  createdAt: string
  order: { orderCode: string } | null
}

type AuditLog = {
  id: string
  action: string
  entity: string
  entityId: string | null
  createdAt: string
  actor: { name: string; email: string } | null
}

type ManagedEventStaff = {
  userId: string
  user: { id: string; name: string; email: string; status: string }
}

type ManagedEvent = {
  id: string
  title: string
  slug: string
  city: string
  venueName: string
  venueAddress: string | null
  description: string | null
  posterUrl: string | null
  startAt: string
  endAt: string | null
  status: string
  reviewNote: string | null
  staff: ManagedEventStaff[]
}

type GateOfficer = { id: string; name: string; email: string }

type ManagedCategory = {
  id: string
  name: string
  price: number
  quota: number
  sold: number
  reserved: number
  isActive: boolean
  maxPerOrder: number
  saleStartAt: string | null
  saleEndAt: string | null
}

type ManagedVoucher = {
  id: string
  code: string
  discountType: 'PERCENT' | 'FIXED'
  discountValue: number
  isActive: boolean
  eventId: string | null
  startAt: string
  endAt: string
}

type GateEvent = {
  id: string
  title: string
  venueName: string
  startAt: string
  status: string
}

type GateStats = { totalTickets: number; checkedIn: number; remaining: number }
type ScanResult = {
  result: 'VALID' | 'ALREADY_USED' | 'INVALID' | 'WRONG_EVENT' | 'CANCELLED'
  ticketCode?: string
  categoryName?: string
  holderName?: string
  usedAt?: string
  previousOfficer?: string | null
}

type AdminData = {
  dashboard: AdminDashboard | null
  users: PageResult<ManagedUser> | null
  roles: ManagedRole[] | null
  permissions: Permission[] | null
  orders: PageResult<ManagedOrder> | null
  emailLogs: PageResult<EmailLog> | null
  auditLogs: PageResult<AuditLog> | null
}

type ManagerData = {
  events: ManagedEvent[] | null
  vouchers: PageResult<ManagedVoucher> | null
  categories: Record<string, ManagedCategory[]>
  gateOfficers: GateOfficer[] | null
}

const getData = async <T,>(path: string): Promise<T> => {
  const response = await apiClient.get<ApiResponse<T>>(path)
  return response.data.data
}

const MAX_POSTER_BYTES = 2 * 1024 * 1024
const POSTER_ACCEPT = 'image/jpeg,image/png,image/webp'

const validatePosterFile = (file: File) => {
  if (!POSTER_ACCEPT.split(',').includes(file.type)) {
    return 'Poster harus berupa gambar JPG, PNG, atau WebP.'
  }
  if (file.size > MAX_POSTER_BYTES) {
    return 'Ukuran poster maksimal 2 MB.'
  }
  return ''
}

const uploadPoster = async (file: File) => {
  const formData = new FormData()
  formData.append('poster', file)
  const response = await apiClient.post<ApiResponse<{ url: string }>>('/manage/events/poster', formData)
  return response.data.data.url
}

const getEventCategories = async (events: ManagedEvent[]) => {
  const entries = await Promise.all(events.map(async (event) => [
    event.id,
    await getData<ManagedCategory[]>(`/manage/events/${event.id}/categories`),
  ] as const))
  return Object.fromEntries(entries)
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amount)

const formatDate = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))

const toDateTimeLocal = (value: string) => {
  const date = new Date(value)
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

const roleLabels: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  EVENT_MANAGER: 'Event Manager',
  GATE_OFFICER: 'Gate Officer',
  CUSTOMER: 'Customer',
}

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
        } else if (user.role === 'EVENT_MANAGER') {
          const [events, vouchers, gateOfficers] = await Promise.all([
            hasPermission(user, 'event.create') ? getData<ManagedEvent[]>('/manage/events') : null,
            hasPermission(user, 'voucher.manage') ? getData<PageResult<ManagedVoucher>>('/manage/vouchers?page=1&limit=20') : null,
            hasPermission(user, 'event.update') ? getData<GateOfficer[]>('/manage/gate-officers') : null,
          ])
          const categories = events && hasPermission(user, 'ticket_category.manage')
            ? await getEventCategories(events)
            : {}
          if (active) setManagerData({ events, vouchers, categories, gateOfficers })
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
    <div className="workspace-page">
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
          <EventManagerWorkspace
            data={managerData}
            loading={loading}
            error={error}
            onReload={reload}
          />
        )}
        </>
      )}
      {user.role === 'EVENT_MANAGER' && (
        <EventManagerWorkspace
          data={managerData}
          loading={loading}
          error={error}
          onReload={reload}
        />
      )}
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

type AdminWorkspaceProps = {
  data: AdminData | null
  loading: boolean
  error: string
  notice: string
  setNotice: (notice: string) => void
  selectedRoleId: number | null
  setSelectedRoleId: (id: number) => void
  roleDrafts: Record<number, string[]>
  setRoleDrafts: (drafts: Record<number, string[]>) => void
  onReload: () => void
}

function SuperAdminWorkspace({
  data,
  loading,
  error,
  notice,
  setNotice,
  selectedRoleId,
  setSelectedRoleId,
  roleDrafts,
  setRoleDrafts,
  onReload,
}: AdminWorkspaceProps) {
  const { user, updateUser } = useAuth()
  const [staffName, setStaffName] = useState('')
  const [staffEmail, setStaffEmail] = useState('')
  const [staffPhone, setStaffPhone] = useState('')
  const [staffPassword, setStaffPassword] = useState('')
  const [staffRole, setStaffRole] = useState<'EVENT_MANAGER' | 'GATE_OFFICER'>('EVENT_MANAGER')
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')

  const createStaff = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await apiClient.post('/admin/users', {
        name: staffName,
        email: staffEmail,
        ...(staffPhone ? { phone: staffPhone } : {}),
        password: staffPassword,
        role: staffRole,
      })
      setStaffName('')
      setStaffEmail('')
      setStaffPhone('')
      setStaffPassword('')
      setNotice('Akun staff berhasil dibuat.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const setUserStatus = async (staff: ManagedUser) => {
    setActionError('')
    setNotice('')
    try {
      await apiClient.patch(`/admin/users/${staff.id}`, {
        status: staff.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
      })
      setNotice(`Status ${staff.name} berhasil diperbarui.`)
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    }
  }

  const saveRolePermissions = async () => {
    if (!selectedRoleId) return
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await apiClient.patch(`/admin/roles/${selectedRoleId}`, {
        permissionCodes: roleDrafts[selectedRoleId] ?? [],
      })
      if (user && selectedRole?.name === user.role) {
        updateUser({ ...user, permissions: roleDrafts[selectedRoleId] ?? [] })
      }
      setNotice('Permission role berhasil diperbarui.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const resendEmail = async (emailLogId: string) => {
    setActionError('')
    setNotice('')
    try {
      const response = await apiClient.post<ApiResponse<{ sent: boolean }>>(
        `/admin/email-logs/${emailLogId}/resend`,
      )
      setNotice(response.data.data.sent ? 'Email berhasil dikirim ulang.' : 'Email belum berhasil dikirim ulang.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    }
  }

  const selectedRole = data?.roles?.find((role) => role.id === selectedRoleId)
  const paidOrders = data?.dashboard?.orderCounts.PAID ?? 0
  const visibleUsers = data?.users?.items ?? []
  const visibleOrders = data?.orders?.items ?? []
  const visibleEmailLogs = data?.emailLogs?.items ?? []
  const visibleAuditLogs = data?.auditLogs?.items ?? []
  const visibleRoles = data?.roles ?? []
  const visiblePermissions = data?.permissions ?? []

  return (
    <>
      <header className="workspace-page-heading" id="overview">
        <div>
          <span className="workspace-eyebrow">PUSAT KENDALI</span>
          <h1>Ringkasan sistem</h1>
          <p>Kelola akses staf dan pantau transaksi. Event organizer diterbitkan setelah review admin.</p>
        </div>
        <span className="workspace-user-chip">{user?.email}</span>
      </header>

      {loading && <p className="workspace-message" role="status">Memuat data operasional...</p>}
      {error && <div className="workspace-alert workspace-alert-error" role="alert">{error}</div>}
      {actionError && <div className="workspace-alert workspace-alert-error" role="alert">{actionError}</div>}
      {notice && <div className="workspace-alert workspace-alert-success" role="status">{notice}</div>}

      {data?.dashboard && (
          <section className="workspace-metrics" aria-label="Ringkasan transaksi">
            <article className="workspace-metric">
              <span>Total pendapatan</span>
              <strong>{formatCurrency(data.dashboard.totalRevenue)}</strong>
              <small>Order berstatus PAID</small>
            </article>
            <article className="workspace-metric">
              <span>Order lunas</span>
              <strong>{paidOrders}</strong>
              <small>{data.dashboard.orderCounts.PENDING ?? 0} menunggu pembayaran</small>
            </article>
            <article className="workspace-metric">
              <span>Tiket terjual</span>
              <strong>{data.dashboard.ticketsSold}</strong>
              <small>Tiket aktif dan sudah digunakan</small>
            </article>
            {data.users && <article className="workspace-metric">
              <span>Akun terpantau</span>
              <strong>{data.users.pagination.total}</strong>
              <small>Seluruh role</small>
            </article>}
          </section>
      )}

      {data?.users && (
          <section className="workspace-panel" id="users">
            <div className="workspace-section-heading">
              <div>
                <span className="workspace-eyebrow">AKSES SISTEM</span>
                <h2>Pengguna dan akun staff</h2>
                <p>Akun Event Manager dan Gate Officer dibuat oleh Super Admin.</p>
              </div>
            </div>
            <form className="workspace-form-grid" onSubmit={createStaff}>
              <label>
                Nama staff
                <input value={staffName} onChange={(event) => setStaffName(event.target.value)} minLength={2} maxLength={100} required />
              </label>
              <label>
                Email
                <input type="email" value={staffEmail} onChange={(event) => setStaffEmail(event.target.value)} required />
              </label>
              <label>
                Nomor telepon
                <input value={staffPhone} onChange={(event) => setStaffPhone(event.target.value)} inputMode="tel" />
              </label>
              <label>
                Password awal
                <input type="password" value={staffPassword} onChange={(event) => setStaffPassword(event.target.value)} minLength={8} required />
              </label>
              <label>
                Role
                <select value={staffRole} onChange={(event) => setStaffRole(event.target.value as typeof staffRole)}>
                  <option value="EVENT_MANAGER">Event Manager</option>
                  <option value="GATE_OFFICER">Gate Officer</option>
                </select>
              </label>
              <button className="workspace-button workspace-button-primary" type="submit" disabled={saving}>
                {saving ? 'Membuat akun...' : 'Buat akun staff'}
              </button>
            </form>
            <div className="workspace-table-wrap">
              <table className="workspace-table">
                <thead><tr><th>Nama</th><th>Email</th><th>Role</th><th>Status</th><th>Aksi</th></tr></thead>
                <tbody>
                  {visibleUsers.map((staff) => (
                    <tr key={staff.id}>
                      <td>{staff.name}</td>
                      <td>{staff.email}</td>
                      <td>{roleLabels[staff.role] ?? staff.role}</td>
                      <td><span className={`workspace-status status-${staff.status.toLowerCase()}`}>{staff.status}</span></td>
                      <td>
                        <button
                          className="workspace-text-button"
                          type="button"
                          disabled={staff.id === user?.id}
                          onClick={() => void setUserStatus(staff)}
                        >
                          {staff.status === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {visibleUsers.length === 0 && <tr><td colSpan={5}>Belum ada akun pada hasil ini.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
      )}

      {data?.roles && data.permissions && (
          <section className="workspace-panel" id="roles">
            <div className="workspace-section-heading">
              <div>
                <span className="workspace-eyebrow">OTORISASI</span>
                <h2>Role dan permission</h2>
                <p>Hak akses API tetap divalidasi backend pada setiap permintaan.</p>
              </div>
              <label className="workspace-role-select">
                Role yang dikelola
                <select
                  value={selectedRoleId ?? ''}
                  onChange={(event) => setSelectedRoleId(Number(event.target.value))}
                >
                  {visibleRoles.map((role) => <option key={role.id} value={role.id}>{roleLabels[role.name] ?? role.name}</option>)}
                </select>
              </label>
            </div>
            {selectedRole && (
              <>
                <p className="workspace-role-description">
                  {selectedRole.description || 'Tidak ada deskripsi.'} · {selectedRole._count.users} akun
                </p>
                <div className="workspace-permission-grid">
                  {visiblePermissions.map((permission) => {
                    const checked = (roleDrafts[selectedRole.id] ?? []).includes(permission.code)
                    return (
                      <label key={permission.code} className="workspace-permission">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => setRoleDrafts({
                            ...roleDrafts,
                            [selectedRole.id]: checked
                              ? (roleDrafts[selectedRole.id] ?? []).filter((code) => code !== permission.code)
                              : [...(roleDrafts[selectedRole.id] ?? []), permission.code],
                          })}
                        />
                        <span><strong>{permission.code}</strong><small>{permission.description}</small></span>
                      </label>
                    )
                  })}
                </div>
                <button className="workspace-button workspace-button-primary" type="button" disabled={saving} onClick={() => void saveRolePermissions()}>
                  {saving ? 'Menyimpan...' : 'Simpan permission'}
                </button>
              </>
            )}
          </section>
      )}

      {data?.orders && (
          <section className="workspace-panel" id="orders">
            <div className="workspace-section-heading">
              <div>
                <span className="workspace-eyebrow">MONITORING</span>
                <h2>Transaksi terbaru</h2>
                <p>Informasi transaksi hanya untuk pemantauan, tidak ada aksi approve atau reject.</p>
              </div>
            </div>
            <div className="workspace-table-wrap">
              <table className="workspace-table">
                <thead><tr><th>Kode order</th><th>Pembeli</th><th>Event</th><th>Total</th><th>Status</th><th>Dibuat</th></tr></thead>
                <tbody>
                  {visibleOrders.map((order) => (
                    <tr key={order.id}>
                      <td>{order.orderCode}</td><td>{order.buyerName}<small>{order.buyerEmail}</small></td>
                      <td>{order.event.title}</td><td>{formatCurrency(order.totalAmount)}</td>
                      <td><span className={`workspace-status status-${order.status.toLowerCase()}`}>{order.status}</span></td>
                      <td>{formatDate(order.createdAt)}</td>
                    </tr>
                  ))}
                  {visibleOrders.length === 0 && <tr><td colSpan={6}>Belum ada transaksi.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
      )}

      {(data?.emailLogs || data?.auditLogs) && (
          <section className="workspace-two-column">
            {data.emailLogs && <div className="workspace-panel" id="email-logs">
              <div className="workspace-section-heading">
                <div><span className="workspace-eyebrow">PENGIRIMAN</span><h2>Email log</h2></div>
              </div>
              <div className="workspace-list">
                {visibleEmailLogs.map((log) => (
                  <article className="workspace-list-row" key={log.id}>
                    <div><strong>{log.subject}</strong><span>{log.toEmail} · {log.type}</span><small>{formatDate(log.createdAt)}</small></div>
                    <div className="workspace-row-actions">
                      <span className={`workspace-status status-${log.status.toLowerCase()}`}>{log.status}</span>
                      {log.status === 'FAILED' && (
                        <button className="workspace-text-button" type="button" onClick={() => void resendEmail(log.id)}>Kirim ulang</button>
                      )}
                    </div>
                  </article>
                ))}
                {visibleEmailLogs.length === 0 && <p className="workspace-empty">Belum ada catatan email.</p>}
              </div>
            </div>}
            {data.auditLogs && <div className="workspace-panel" id="audit-logs">
              <div className="workspace-section-heading">
                <div><span className="workspace-eyebrow">JEJAK AKSI</span><h2>Audit log</h2></div>
              </div>
              <div className="workspace-list">
                {visibleAuditLogs.map((log) => (
                  <article className="workspace-list-row" key={log.id}>
                    <div><strong>{log.action}</strong><span>{log.entity}{log.entityId ? ` · ${log.entityId}` : ''}</span><small>{log.actor?.name ?? 'Sistem'} · {formatDate(log.createdAt)}</small></div>
                  </article>
                ))}
                {visibleAuditLogs.length === 0 && <p className="workspace-empty">Belum ada catatan audit.</p>}
              </div>
            </div>}
          </section>
      )}

      {user?.role === 'SUPER_ADMIN' && <section className="workspace-panel workspace-pricing-callout">
            <div>
              <span className="workspace-eyebrow">BIAYA PLATFORM</span>
              <h2>Komisi marketplace</h2>
              <p>Komisi 5% diambil dari harga tiket setelah voucher. Pembeli tidak dikenakan biaya tambahan.</p>
            </div>
          </section>}
    </>
  )
}

type EventManagerWorkspaceProps = {
  data: ManagerData | null
  loading: boolean
  error: string
  onReload: () => void
}

function EventManagerWorkspace({ data, loading, error, onReload }: EventManagerWorkspaceProps) {
  const { user } = useAuth()
  const [title, setTitle] = useState('')
  const [venueName, setVenueName] = useState('')
  const [city, setCity] = useState('')
  const [startAt, setStartAt] = useState('')
  const [endAt, setEndAt] = useState('')
  const [description, setDescription] = useState('')
  const [voucherCode, setVoucherCode] = useState('')
  const [voucherEventId, setVoucherEventId] = useState('')
  const [discountType, setDiscountType] = useState<'PERCENT' | 'FIXED'>('PERCENT')
  const [discountValue, setDiscountValue] = useState('')
  const [voucherStartAt, setVoucherStartAt] = useState('')
  const [voucherEndAt, setVoucherEndAt] = useState('')
  const [categoryEventId, setCategoryEventId] = useState('')
  const [categoryName, setCategoryName] = useState('')
  const [categoryPrice, setCategoryPrice] = useState('0')
  const [categoryQuota, setCategoryQuota] = useState('100')
  const [categoryMaxPerOrder, setCategoryMaxPerOrder] = useState('5')
  const [categorySaleStartAt, setCategorySaleStartAt] = useState('')
  const [categorySaleEndAt, setCategorySaleEndAt] = useState('')
  const [editingEventId, setEditingEventId] = useState('')
  const [editTitle, setEditTitle] = useState('')
  const [editVenueName, setEditVenueName] = useState('')
  const [editCity, setEditCity] = useState('')
  const [editVenueAddress, setEditVenueAddress] = useState('')
  const [editStartAt, setEditStartAt] = useState('')
  const [editEndAt, setEditEndAt] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [createPosterFile, setCreatePosterFile] = useState<File | null>(null)
  const [createPosterPreview, setCreatePosterPreview] = useState('')
  const [createPosterInputKey, setCreatePosterInputKey] = useState(0)
  const [editPosterFile, setEditPosterFile] = useState<File | null>(null)
  const [editPosterPreview, setEditPosterPreview] = useState('')
  const [editPosterRemoved, setEditPosterRemoved] = useState(false)
  const [editPosterInputKey, setEditPosterInputKey] = useState(0)
  const [editingCategoryId, setEditingCategoryId] = useState('')
  const [editCategoryName, setEditCategoryName] = useState('')
  const [editCategoryPrice, setEditCategoryPrice] = useState('')
  const [editCategoryQuota, setEditCategoryQuota] = useState('')
  const [editCategoryMaxPerOrder, setEditCategoryMaxPerOrder] = useState('')
  const [editCategorySaleStartAt, setEditCategorySaleStartAt] = useState('')
  const [editCategorySaleEndAt, setEditCategorySaleEndAt] = useState('')
  const [staffEventId, setStaffEventId] = useState('')
  const [assignOfficerId, setAssignOfficerId] = useState('')
  const [staffBusy, setStaffBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => () => {
    if (createPosterPreview) URL.revokeObjectURL(createPosterPreview)
  }, [createPosterPreview])

  useEffect(() => () => {
    if (editPosterPreview) URL.revokeObjectURL(editPosterPreview)
  }, [editPosterPreview])

  const handleCreatePosterChange = (changeEvent: ChangeEvent<HTMLInputElement>) => {
    const file = changeEvent.target.files?.[0] ?? null
    if (!file) {
      if (createPosterPreview) URL.revokeObjectURL(createPosterPreview)
      setCreatePosterFile(null)
      setCreatePosterPreview('')
      return
    }
    const validationError = validatePosterFile(file)
    if (validationError) {
      setActionError(validationError)
      setNotice('')
      if (createPosterPreview) URL.revokeObjectURL(createPosterPreview)
      setCreatePosterFile(null)
      setCreatePosterPreview('')
      setCreatePosterInputKey((key) => key + 1)
      return
    }
    if (createPosterPreview) URL.revokeObjectURL(createPosterPreview)
    setActionError('')
    setNotice('')
    setCreatePosterFile(file)
    setCreatePosterPreview(URL.createObjectURL(file))
  }

  const clearCreatePoster = () => {
    if (createPosterPreview) URL.revokeObjectURL(createPosterPreview)
    setCreatePosterFile(null)
    setCreatePosterPreview('')
    setCreatePosterInputKey((key) => key + 1)
  }

  const handleEditPosterChange = (changeEvent: ChangeEvent<HTMLInputElement>) => {
    const file = changeEvent.target.files?.[0] ?? null
    if (!file) return
    const validationError = validatePosterFile(file)
    if (validationError) {
      setActionError(validationError)
      setNotice('')
      setEditPosterInputKey((key) => key + 1)
      return
    }
    if (editPosterPreview) URL.revokeObjectURL(editPosterPreview)
    setActionError('')
    setNotice('')
    setEditPosterRemoved(false)
    setEditPosterFile(file)
    setEditPosterPreview(URL.createObjectURL(file))
  }

  const removeEditPoster = () => {
    if (editPosterPreview) URL.revokeObjectURL(editPosterPreview)
    setEditPosterFile(null)
    setEditPosterPreview('')
    setEditPosterRemoved(true)
    setEditPosterInputKey((key) => key + 1)
  }

  const createEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const start = new Date(startAt)
    const end = new Date(endAt)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      setActionError('Waktu mulai dan waktu selesai wajib diisi.')
      setNotice('')
      return
    }
    if (end <= start) {
      setActionError('Waktu selesai harus setelah waktu mulai.')
      setNotice('')
      return
    }
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      const uploadedPosterUrl = createPosterFile ? await uploadPoster(createPosterFile) : null
      await apiClient.post('/manage/events', {
        title,
        venueName,
        city,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(uploadedPosterUrl ? { posterUrl: uploadedPosterUrl } : {}),
      })
      setTitle('')
      setVenueName('')
      setCity('')
      setStartAt('')
      setEndAt('')
      setDescription('')
      if (createPosterPreview) URL.revokeObjectURL(createPosterPreview)
      setCreatePosterFile(null)
      setCreatePosterPreview('')
      setCreatePosterInputKey((key) => key + 1)
      setNotice('Event berhasil dibuat sebagai draft.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const startEditEvent = (event: ManagedEvent) => {
    setEditingCategoryId('')
    setStaffEventId('')
    setEditingEventId(event.id)
    setEditTitle(event.title)
    setEditVenueName(event.venueName)
    setEditCity(event.city)
    setEditVenueAddress(event.venueAddress ?? '')
    setEditStartAt(toDateTimeLocal(event.startAt))
    setEditEndAt(event.endAt ? toDateTimeLocal(event.endAt) : '')
    setEditDescription(event.description ?? '')
    if (editPosterPreview) URL.revokeObjectURL(editPosterPreview)
    setEditPosterFile(null)
    setEditPosterPreview('')
    setEditPosterRemoved(false)
    setEditPosterInputKey((key) => key + 1)
    setActionError('')
    setNotice('')
  }

  const cancelEditEvent = () => {
    setEditingEventId('')
    if (editPosterPreview) URL.revokeObjectURL(editPosterPreview)
    setEditPosterFile(null)
    setEditPosterPreview('')
    setEditPosterRemoved(false)
    setEditPosterInputKey((key) => key + 1)
    setActionError('')
  }

  const saveEventEdit = async (formEvent: FormEvent<HTMLFormElement>, eventId: string) => {
    formEvent.preventDefault()
    const start = new Date(editStartAt)
    const end = new Date(editEndAt)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      setActionError('Waktu mulai dan waktu selesai wajib diisi.')
      setNotice('')
      return
    }
    if (end <= start) {
      setActionError('Waktu selesai harus setelah waktu mulai.')
      setNotice('')
      return
    }
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      const posterUrl = editPosterFile
        ? await uploadPoster(editPosterFile)
        : editPosterRemoved
          ? null
          : undefined
      await apiClient.patch(`/manage/events/${eventId}`, {
        title: editTitle.trim(),
        venueName: editVenueName.trim(),
        city: editCity.trim(),
        venueAddress: editVenueAddress.trim() ? editVenueAddress.trim() : null,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
        description: editDescription.trim() ? editDescription.trim() : null,
        ...(posterUrl !== undefined ? { posterUrl } : {}),
      })
      setEditingEventId('')
      if (editPosterPreview) URL.revokeObjectURL(editPosterPreview)
      setEditPosterFile(null)
      setEditPosterPreview('')
      setEditPosterRemoved(false)
      setNotice('Perubahan event berhasil disimpan.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const startEditCategory = (category: ManagedCategory) => {
    setEditingEventId('')
    setStaffEventId('')
    setEditingCategoryId(category.id)
    setEditCategoryName(category.name)
    setEditCategoryPrice(String(category.price))
    setEditCategoryQuota(String(category.quota))
    setEditCategoryMaxPerOrder(String(category.maxPerOrder))
    setEditCategorySaleStartAt(category.saleStartAt ? toDateTimeLocal(category.saleStartAt) : '')
    setEditCategorySaleEndAt(category.saleEndAt ? toDateTimeLocal(category.saleEndAt) : '')
    setActionError('')
    setNotice('')
  }

  const cancelEditCategory = () => {
    setEditingCategoryId('')
    setActionError('')
  }

  const saveCategoryEdit = async (formEvent: FormEvent<HTMLFormElement>, eventId: string, categoryId: string) => {
    formEvent.preventDefault()
    const saleStart = new Date(editCategorySaleStartAt)
    const saleEnd = new Date(editCategorySaleEndAt)
    if (Number.isNaN(saleStart.getTime()) || Number.isNaN(saleEnd.getTime())) {
      setActionError('Jadwal penjualan wajib diisi.')
      setNotice('')
      return
    }
    if (saleEnd <= saleStart) {
      setActionError('Waktu tutup penjualan harus setelah waktu mulai penjualan.')
      setNotice('')
      return
    }
    const selectedEvent = data?.events?.find((item) => item.id === eventId)
    if (selectedEvent && saleEnd > new Date(selectedEvent.startAt)) {
      setActionError('Waktu tutup penjualan tidak boleh melewati waktu mulai event.')
      setNotice('')
      return
    }
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await apiClient.patch(`/manage/events/${eventId}/categories/${categoryId}`, {
        name: editCategoryName.trim(),
        price: Number(editCategoryPrice),
        quota: Number(editCategoryQuota),
        maxPerOrder: Number(editCategoryMaxPerOrder),
        saleStartAt: saleStart.toISOString(),
        saleEndAt: saleEnd.toISOString(),
      })
      setEditingCategoryId('')
      setNotice('Perubahan kategori tiket berhasil disimpan.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const createVoucher = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const failValidation = (message: string) => {
      setActionError(message)
      setNotice('')
    }

    const trimmedCode = voucherCode.trim()
    if (!trimmedCode) return failValidation('Kode voucher wajib diisi.')
    if (trimmedCode.length < 3) return failValidation('Kode voucher minimal 3 karakter.')
    if (trimmedCode.length > 32) return failValidation('Kode voucher maksimal 32 karakter.')
    if (!/^[A-Za-z0-9_-]+$/.test(trimmedCode)) {
      return failValidation('Kode voucher hanya boleh berisi huruf, angka, tanda hubung, atau garis bawah.')
    }
    if (!activeVoucherEventId) return failValidation('Event wajib dipilih.')
    if (!discountType) return failValidation('Jenis diskon wajib dipilih.')
    if (!discountValue.trim()) return failValidation('Nilai diskon wajib diisi.')
    const parsedDiscount = Number(discountValue)
    if (!Number.isFinite(parsedDiscount) || parsedDiscount < 1) {
      return failValidation('Nilai diskon minimal 1.')
    }
    if (discountType === 'PERCENT' && parsedDiscount > 100) {
      return failValidation('Nilai diskon persentase maksimal 100%.')
    }
    if (!voucherStartAt) return failValidation('Tanggal mulai wajib diisi.')
    if (!voucherEndAt) return failValidation('Tanggal berakhir wajib diisi.')
    const startDate = new Date(voucherStartAt)
    const endDate = new Date(voucherEndAt)
    if (Number.isNaN(startDate.getTime())) return failValidation('Tanggal mulai tidak valid.')
    if (Number.isNaN(endDate.getTime())) return failValidation('Tanggal berakhir tidak valid.')
    if (endDate <= startDate) return failValidation('Waktu berakhir harus setelah waktu mulai.')

    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await apiClient.post('/manage/vouchers', {
        code: trimmedCode,
        eventId: activeVoucherEventId,
        discountType,
        discountValue: parsedDiscount,
        startAt: startDate.toISOString(),
        endAt: endDate.toISOString(),
        isActive: true,
        memberOnly: false,
        minPurchase: 0,
      })
      setVoucherCode('')
      setDiscountValue('')
      setVoucherStartAt('')
      setVoucherEndAt('')
      setNotice('Voucher berhasil dibuat.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const createCategory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!activeCategoryEventId) return
    const saleStart = new Date(categorySaleStartAt)
    const saleEnd = new Date(categorySaleEndAt)
    if (Number.isNaN(saleStart.getTime()) || Number.isNaN(saleEnd.getTime())) {
      setActionError('Jadwal penjualan wajib diisi.')
      setNotice('')
      return
    }
    if (saleEnd <= saleStart) {
      setActionError('Waktu tutup penjualan harus setelah waktu mulai penjualan.')
      setNotice('')
      return
    }
    const selectedEvent = events.find((item) => item.id === activeCategoryEventId)
    if (selectedEvent && saleEnd > new Date(selectedEvent.startAt)) {
      setActionError('Waktu tutup penjualan tidak boleh melewati waktu mulai event.')
      setNotice('')
      return
    }
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await apiClient.post(`/manage/events/${activeCategoryEventId}/categories`, {
        name: categoryName,
        price: Number(categoryPrice),
        quota: Number(categoryQuota),
        maxPerOrder: Number(categoryMaxPerOrder),
        saleStartAt: saleStart.toISOString(),
        saleEndAt: saleEnd.toISOString(),
      })
      setCategoryName('')
      setCategorySaleStartAt('')
      setCategorySaleEndAt('')
      setNotice('Kategori tiket berhasil dibuat.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const updateEventStatus = async (eventId: string, status: string) => {
    setActionError('')
    setNotice('')
    try {
      await apiClient.patch(`/manage/events/${eventId}`, { status })
      setNotice(`Status event diperbarui menjadi ${status}.`)
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    }
  }

  const submitEventForReview = async (eventId: string) => {
    setActionError('')
    setNotice('')
    try {
      await apiClient.post(`/manage/events/${eventId}/submit`)
      setNotice('Event diajukan. Admin akan meninjau sebelum event terbit.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    }
  }

  const openStaffPanel = (event: ManagedEvent) => {
    setEditingEventId('')
    setEditingCategoryId('')
    setStaffEventId((current) => (current === event.id ? '' : event.id))
    setAssignOfficerId('')
    setActionError('')
    setNotice('')
  }

  const assignGateOfficer = async (formEvent: FormEvent<HTMLFormElement>, eventId: string) => {
    formEvent.preventDefault()
    if (!assignOfficerId) {
      setActionError('Pilih Gate Officer yang akan ditugaskan.')
      setNotice('')
      return
    }
    setStaffBusy(true)
    setActionError('')
    setNotice('')
    try {
      await apiClient.post(`/manage/events/${eventId}/staff`, { userId: assignOfficerId })
      setAssignOfficerId('')
      setNotice('Gate Officer berhasil ditugaskan ke event.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setStaffBusy(false)
    }
  }

  const unassignGateOfficer = async (eventId: string, userId: string) => {
    setStaffBusy(true)
    setActionError('')
    setNotice('')
    try {
      await apiClient.delete(`/manage/events/${eventId}/staff/${userId}`)
      setNotice('Penugasan Gate Officer dicabut.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setStaffBusy(false)
    }
  }

  const activeVoucherEventId = voucherEventId || data?.events?.[0]?.id || ''
  const activeCategoryEventId = categoryEventId || data?.events?.[0]?.id || ''
  const events = data?.events ?? []
  const gateOfficers = data?.gateOfficers ?? []
  const availableGateOfficers = (event: ManagedEvent) => {
    const assignedIds = new Set((event.staff ?? []).map((assignment) => assignment.userId))
    return gateOfficers.filter((officer) => !assignedIds.has(officer.id))
  }
  const activeCategoryEvent = events.find((event) => event.id === activeCategoryEventId)
  const canEditCategories = Boolean(activeCategoryEvent && ['DRAFT', 'REJECTED'].includes(activeCategoryEvent.status))
  const vouchers = data?.vouchers?.items ?? []
  const categoryEvents = events.filter((event) => data?.categories[event.id] !== undefined)

  return (
    <>
      <header className="workspace-page-heading" id="overview">
        <div>
          <span className="workspace-eyebrow">OPERASIONAL EVENT</span>
          {user?.role === 'SUPER_ADMIN'
            ? <h2 className="workspace-secondary-heading">Pengelolaan event</h2>
            : <h1>Kelola event Anda</h1>}
          <p>{user?.role === 'SUPER_ADMIN'
            ? 'Kelola event dan voucher di seluruh sistem.'
            : 'Event Manager mengelola event milik organizer tempat akunnya terdaftar.'}</p>
        </div>
      </header>
      {loading && <p className="workspace-message" role="status">Memuat event dan voucher...</p>}
      {error && <div className="workspace-alert workspace-alert-error" role="alert">{error}</div>}
      {actionError && <div className="workspace-alert workspace-alert-error" role="alert">{actionError}</div>}
      {notice && <div className="workspace-alert workspace-alert-success" role="status">{notice}</div>}
      {data && (
        <>
          <section className="workspace-metrics workspace-metrics-compact">
            {data.events && <article className="workspace-metric">
              <span>{user?.role === 'SUPER_ADMIN' ? 'Event terdaftar' : 'Event dikelola'}</span>
              <strong>{data.events.length}</strong>
              <small>{user?.role === 'SUPER_ADMIN' ? 'Semua event' : 'Event milik organizer Anda'}</small>
            </article>}
            {data.vouchers && <article className="workspace-metric"><span>Voucher</span><strong>{data.vouchers.pagination.total}</strong><small>Voucher yang dibuat</small></article>}
          </section>
          {data.events && <section className="workspace-panel" id="events">
            <div className="workspace-section-heading">
              <div>
                <span className="workspace-eyebrow">KATALOG EVENT</span>
                <h2>Event yang dikelola</h2>
                <p className="workspace-hint">Status event berpindah otomatis mengikuti waktu mulai dan waktu selesai. Tombol Mulai event dan Selesaikan event tetap bisa dipakai untuk menjalankan lebih awal.</p>
              </div>
            </div>
            <div className="workspace-event-list">
              {events.map((event) => {
                const isEditing = editingEventId === event.id
                const editPosterSrc = editPosterPreview || (!editPosterRemoved ? resolveAssetUrl(event.posterUrl) : null)
                return (
                <article className={`workspace-event-card${isEditing ? ' is-editing' : ''}`} key={event.id}>
                  {isEditing ? (
                    <form className="workspace-form-grid workspace-event-edit-form" onSubmit={(formEvent) => void saveEventEdit(formEvent, event.id)}>
                      <label>Nama event<input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} minLength={3} maxLength={200} required /></label>
                      <label>Venue<input value={editVenueName} onChange={(event) => setEditVenueName(event.target.value)} minLength={2} maxLength={200} required /></label>
                      <label>Kota<input value={editCity} onChange={(event) => setEditCity(event.target.value)} minLength={2} maxLength={100} required /></label>
                      <label>Waktu mulai<input type="datetime-local" value={editStartAt} onChange={(event) => setEditStartAt(event.target.value)} required /></label>
                      <label>Waktu selesai<input type="datetime-local" value={editEndAt} onChange={(event) => setEditEndAt(event.target.value)} required /></label>
                      <label>Alamat venue (opsional)<input value={editVenueAddress} onChange={(event) => setEditVenueAddress(event.target.value)} maxLength={500} /></label>
                      <label className="workspace-field-wide">Deskripsi<textarea value={editDescription} onChange={(event) => setEditDescription(event.target.value)} maxLength={10000} rows={3} /></label>
                      <div className="workspace-field-wide workspace-poster-field">
                        <label htmlFor={`edit-event-poster-${event.id}`}>Poster event</label>
                        {editPosterSrc ? (
                          <div className="workspace-poster-preview">
                            <img src={editPosterSrc} alt="Pratinjau poster event" width="120" height="160" />
                            <button
                              className="workspace-text-button workspace-danger-button"
                              type="button"
                              onClick={removeEditPoster}
                              disabled={saving}
                            >
                              Hapus poster
                            </button>
                          </div>
                        ) : (
                          <p className="workspace-poster-empty">Belum ada poster untuk event ini.</p>
                        )}
                        <input
                          key={editPosterInputKey}
                          id={`edit-event-poster-${event.id}`}
                          type="file"
                          accept={POSTER_ACCEPT}
                          onChange={handleEditPosterChange}
                          disabled={saving}
                        />
                        <small>
                          {editPosterRemoved && !editPosterFile ? 'Poster akan dihapus setelah perubahan disimpan. ' : ''}
                          Format JPG, PNG, atau WebP. Ukuran maksimal 2 MB.
                        </small>
                      </div>
                      <div className="workspace-event-edit-actions">
                        <button className="workspace-button workspace-button-primary" type="submit" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan perubahan'}</button>
                        <button className="workspace-button workspace-button-secondary" type="button" onClick={cancelEditEvent} disabled={saving}>Batal</button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="workspace-event-body">
                        {event.posterUrl && (
                          <img
                            className="workspace-event-thumb"
                            src={resolveAssetUrl(event.posterUrl) ?? undefined}
                            alt=""
                            width="56"
                            height="56"
                            loading="lazy"
                          />
                        )}
                        <div>
                          <span className={`workspace-status status-${event.status.toLowerCase()}`}>{event.status}</span>
                          <h3>{event.title}</h3>
                          <p>{event.venueName}, {event.city}</p>
                          <small>{formatDate(event.startAt)}{event.endAt ? ` sampai ${formatDate(event.endAt)}` : ' · waktu selesai belum diatur'}</small>
                        {hasPermission(user, 'event.update') && <div className="workspace-event-actions">
                          <button
                            className="workspace-text-button"
                            type="button"
                            aria-expanded={staffEventId === event.id}
                            aria-controls={`staff-panel-${event.id}`}
                            onClick={() => openStaffPanel(event)}
                          >
                            Atur Gate Officer
                          </button>
                          {['DRAFT', 'REJECTED'].includes(event.status) && (
                            <button className="workspace-text-button" type="button" onClick={() => startEditEvent(event)}>
                              Edit event
                            </button>
                          )}
                          {event.status === 'DRAFT' && (
                            <button
                              className="workspace-text-button"
                              type="button"
                              disabled={!data.categories[event.id]?.some((category) => category.isActive)}
                              onClick={() => void submitEventForReview(event.id)}
                            >
                              Ajukan review
                            </button>
                          )}
                          {event.status === 'REJECTED' && (
                            <button className="workspace-text-button" type="button" onClick={() => void submitEventForReview(event.id)}>
                              Ajukan review ulang
                            </button>
                          )}
                          {event.status === 'PUBLISHED' && (
                            <button className="workspace-text-button" type="button" onClick={() => void updateEventStatus(event.id, 'ONGOING')}>
                              Mulai event
                            </button>
                          )}
                          {event.status === 'ONGOING' && (
                            <button className="workspace-text-button" type="button" onClick={() => void updateEventStatus(event.id, 'FINISHED')}>
                              Selesaikan event
                            </button>
                          )}
                          {['DRAFT', 'PUBLISHED', 'ONGOING'].includes(event.status) && (
                            <button className="workspace-text-button workspace-danger-button" type="button" onClick={() => void updateEventStatus(event.id, 'CANCELLED')}>
                              Batalkan
                            </button>
                          )}
                        </div>}
                        {staffEventId === event.id && (
                          <div className="workspace-staff-panel" id={`staff-panel-${event.id}`}>
                            <div className="workspace-staff-heading">
                              <strong>Gate Officer event</strong>
                              <small>Hanya petugas yang ditugaskan di sini yang dapat memindai tiket event ini lewat aplikasi mobile.</small>
                            </div>
                            <div className="workspace-staff-list">
                              {(event.staff ?? []).map((assignment) => (
                                <div className="workspace-staff-row" key={assignment.userId}>
                                  <div>
                                    <strong>{assignment.user.name}</strong>
                                    <small>{assignment.user.email}{assignment.user.status !== 'ACTIVE' ? ' · akun nonaktif' : ''}</small>
                                  </div>
                                  <button
                                    className="workspace-text-button workspace-danger-button"
                                    type="button"
                                    disabled={staffBusy}
                                    onClick={() => void unassignGateOfficer(event.id, assignment.userId)}
                                  >
                                    Cabut
                                  </button>
                                </div>
                              ))}
                              {(event.staff ?? []).length === 0 && (
                                <p className="workspace-empty">Belum ada Gate Officer yang ditugaskan ke event ini.</p>
                              )}
                            </div>
                            {availableGateOfficers(event).length > 0 ? (
                              <form className="workspace-staff-form" onSubmit={(formEvent) => void assignGateOfficer(formEvent, event.id)}>
                                <label>
                                  Gate Officer
                                  <select value={assignOfficerId} onChange={(selectEvent) => setAssignOfficerId(selectEvent.target.value)} required>
                                    <option value="">Pilih Gate Officer</option>
                                    {availableGateOfficers(event).map((officer) => (
                                      <option key={officer.id} value={officer.id}>{officer.name} ({officer.email})</option>
                                    ))}
                                  </select>
                                </label>
                                <button className="workspace-button workspace-button-primary" type="submit" disabled={staffBusy || !assignOfficerId}>
                                  {staffBusy ? 'Memproses...' : 'Tugaskan'}
                                </button>
                              </form>
                            ) : (
                              <p className="workspace-empty">
                                {gateOfficers.length === 0
                                  ? 'Belum ada akun Gate Officer aktif. Minta Super Admin membuat akun staff dengan role Gate Officer.'
                                  : 'Semua akun Gate Officer aktif sudah ditugaskan ke event ini.'}
                              </p>
                            )}
                            <div className="workspace-staff-actions">
                              <button
                                className="workspace-button workspace-button-secondary"
                                type="button"
                                onClick={() => {
                                  setStaffEventId('')
                                  setAssignOfficerId('')
                                }}
                              >
                                Tutup
                              </button>
                            </div>
                          </div>
                        )}
                        {event.status === 'PENDING_REVIEW' && (
                          <small>Menunggu review admin. Perubahan event ditahan sampai admin memutuskan.</small>
                        )}
                        {event.status === 'REJECTED' && event.reviewNote && (
                          <small>Catatan admin: {event.reviewNote}</small>
                        )}
                        {event.status === 'DRAFT' && !data.categories[event.id]?.some((category) => category.isActive) && (
                          <small>Tambahkan kategori tiket aktif sebelum mengajukan review.</small>
                        )}
                        </div>
                      </div>
                      <span className="workspace-event-slug">{event.slug}</span>
                    </>
                  )}
                </article>
                )
              })}
              {events.length === 0 && <p className="workspace-empty">Belum ada event. Buat draft event pertama Anda.</p>}
            </div>
            {hasPermission(user, 'event.create') && (user?.role === 'SUPER_ADMIN' || user?.organizer?.status === 'VERIFIED') && <form className="workspace-form-grid" onSubmit={createEvent}>
              <label>Nama event<input value={title} onChange={(event) => setTitle(event.target.value)} minLength={3} maxLength={200} required /></label>
              <label>Venue<input value={venueName} onChange={(event) => setVenueName(event.target.value)} minLength={2} required /></label>
              <label>Kota<input value={city} onChange={(event) => setCity(event.target.value)} minLength={2} required /></label>
              <label>Waktu mulai<input type="datetime-local" value={startAt} onChange={(event) => setStartAt(event.target.value)} required /></label>
              <label>
                Waktu selesai
                <input
                  type="datetime-local"
                  value={endAt}
                  onChange={(event) => {
                    setEndAt(event.target.value)
                    event.currentTarget.setCustomValidity('')
                  }}
                  onInvalid={(event) => {
                    const input = event.currentTarget
                    if (input.validity.valueMissing) {
                      input.setCustomValidity('Waktu selesai event wajib diisi.')
                    } else {
                      input.setCustomValidity('')
                    }
                  }}
                  required
                />
              </label>
              <label className="workspace-field-wide">Deskripsi<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={10000} rows={3} /></label>
              <div className="workspace-field-wide workspace-poster-field">
                <label htmlFor="create-event-poster">Poster event (opsional)</label>
                <input
                  key={createPosterInputKey}
                  id="create-event-poster"
                  type="file"
                  accept={POSTER_ACCEPT}
                  onChange={handleCreatePosterChange}
                  disabled={saving}
                />
                <small>Format JPG, PNG, atau WebP. Ukuran maksimal 2 MB.</small>
                {createPosterPreview && (
                  <div className="workspace-poster-preview">
                    <img src={createPosterPreview} alt="Pratinjau poster event" width="120" height="160" />
                    <button
                      className="workspace-text-button workspace-danger-button"
                      type="button"
                      onClick={clearCreatePoster}
                      disabled={saving}
                    >
                      Hapus pilihan
                    </button>
                  </div>
                )}
              </div>
              <button className="workspace-button workspace-button-primary" type="submit" disabled={saving}>{saving ? 'Membuat event...' : 'Buat draft event'}</button>
            </form>}
            {hasPermission(user, 'event.create') && user?.role !== 'SUPER_ADMIN' && user?.organizer?.status !== 'VERIFIED' && (
              <p className="workspace-hint">
                {user?.organizer
                  ? 'Organizer Anda belum terverifikasi. Event baru dapat dibuat setelah admin menyetujui organizer.'
                  : 'Akun ini belum terhubung ke organizer. Daftar sebagai organizer untuk membuat event.'}
              </p>
            )}
            {hasPermission(user, 'ticket_category.manage') && categoryEvents.length > 0 && (
              <div className="workspace-category-manager">
                <div className="workspace-section-heading">
                  <div><span className="workspace-eyebrow">KATEGORI TIKET</span><h2>Atur tiket event</h2></div>
                  <label className="workspace-role-select">
                    Event
                    <select
                      value={activeCategoryEventId}
                      onChange={(event) => {
                        setCategoryEventId(event.target.value)
                        setEditingCategoryId('')
                      }}
                    >
                      {categoryEvents.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
                    </select>
                  </label>
                </div>
                <div className="workspace-category-list">
                  {(data.categories[activeCategoryEventId] ?? []).map((category) => (
                    editingCategoryId === category.id ? (
                      <form className="workspace-form-grid workspace-category-edit-form" key={category.id} onSubmit={(formEvent) => void saveCategoryEdit(formEvent, activeCategoryEventId, category.id)}>
                        <label>Nama kategori<input value={editCategoryName} onChange={(event) => setEditCategoryName(event.target.value)} maxLength={100} required /></label>
                        <label>Harga tiket (Rp)<input type="number" min={0} value={editCategoryPrice} onChange={(event) => setEditCategoryPrice(event.target.value)} required /></label>
                        <label>Kuota<input type="number" min={0} value={editCategoryQuota} onChange={(event) => setEditCategoryQuota(event.target.value)} required /></label>
                        <label>Maksimal per order<input type="number" min={1} max={100} value={editCategoryMaxPerOrder} onChange={(event) => setEditCategoryMaxPerOrder(event.target.value)} required /></label>
                        <label>Mulai penjualan<input type="datetime-local" value={editCategorySaleStartAt} onChange={(event) => setEditCategorySaleStartAt(event.target.value)} required /></label>
                        <label>Tutup penjualan<input type="datetime-local" value={editCategorySaleEndAt} onChange={(event) => setEditCategorySaleEndAt(event.target.value)} required /></label>
                        <div className="workspace-event-edit-actions">
                          <button className="workspace-button workspace-button-primary" type="submit" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan kategori'}</button>
                          <button className="workspace-button workspace-button-secondary" type="button" onClick={cancelEditCategory} disabled={saving}>Batal</button>
                        </div>
                      </form>
                    ) : (
                      <div className="workspace-category-row" key={category.id}>
                        <div className="workspace-category-name">
                          <strong>{category.name}</strong>
                          <small>{category.saleStartAt && category.saleEndAt
                            ? `${formatDate(category.saleStartAt)} sampai ${formatDate(category.saleEndAt)}`
                            : 'Jadwal penjualan belum diatur'}</small>
                        </div>
                        <span>{formatCurrency(category.price)}</span>
                        <span>{category.sold + category.reserved} / {category.quota} terpakai atau dipesan</span>
                        <div className="workspace-category-actions">
                          <span>{category.isActive ? 'Aktif' : 'Nonaktif'}</span>
                          {canEditCategories && hasPermission(user, 'ticket_category.manage') && (
                            <button className="workspace-text-button" type="button" onClick={() => startEditCategory(category)}>Edit</button>
                          )}
                        </div>
                      </div>
                    )
                  ))}
                  {(data.categories[activeCategoryEventId] ?? []).length === 0 && (
                    <p className="workspace-empty">Belum ada kategori tiket untuk event ini.</p>
                  )}
                </div>
                <form className="workspace-form-grid" onSubmit={createCategory}>
                  <label>Nama kategori<input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} maxLength={100} required /></label>
                  <label>Harga tiket (Rp)<input type="number" min={0} value={categoryPrice} onChange={(event) => setCategoryPrice(event.target.value)} required /></label>
                  <label>Kuota<input type="number" min={0} value={categoryQuota} onChange={(event) => setCategoryQuota(event.target.value)} required /></label>
                  <label>Maksimal per order<input type="number" min={1} max={100} value={categoryMaxPerOrder} onChange={(event) => setCategoryMaxPerOrder(event.target.value)} required /></label>
                  <label>
                    Mulai penjualan
                    <input
                      type="datetime-local"
                      value={categorySaleStartAt}
                      onChange={(event) => {
                        setCategorySaleStartAt(event.target.value)
                        event.currentTarget.setCustomValidity('')
                      }}
                      onInvalid={(event) => {
                        const input = event.currentTarget
                        if (input.validity.valueMissing) {
                          input.setCustomValidity('Waktu mulai penjualan wajib diisi.')
                        } else {
                          input.setCustomValidity('')
                        }
                      }}
                      required
                    />
                  </label>
                  <label>
                    Tutup penjualan
                    <input
                      type="datetime-local"
                      value={categorySaleEndAt}
                      onChange={(event) => {
                        setCategorySaleEndAt(event.target.value)
                        event.currentTarget.setCustomValidity('')
                      }}
                      onInvalid={(event) => {
                        const input = event.currentTarget
                        if (input.validity.valueMissing) {
                          input.setCustomValidity('Waktu tutup penjualan wajib diisi.')
                        } else {
                          input.setCustomValidity('')
                        }
                      }}
                      required
                    />
                  </label>
                  <button className="workspace-button workspace-button-primary" type="submit" disabled={saving}>{saving ? 'Membuat kategori...' : 'Tambah kategori'}</button>
                </form>
              </div>
            )}
          </section>}
          {data.vouchers && <section className="workspace-panel" id="vouchers">
            <div className="workspace-section-heading">
              <div>
                <span className="workspace-eyebrow">PROMOSI</span>
                <h2>Voucher event</h2>
                <p>{user?.role === 'EVENT_MANAGER'
                  ? 'Voucher hanya dapat dipakai pada event yang dikelola akun ini.'
                  : 'Pilih event yang terkait dengan voucher.'}</p>
              </div>
            </div>
            <div className="workspace-table-wrap">
              <table className="workspace-table">
                <thead><tr><th>Kode</th><th>Event</th><th>Diskon</th><th>Status</th><th>Periode</th></tr></thead>
                <tbody>
                  {vouchers.map((voucher) => (
                    <tr key={voucher.id}>
                      <td>{voucher.code}</td>
                      <td>{events.find((event) => event.id === voucher.eventId)?.title ?? 'Event tidak ditemukan'}</td>
                      <td>{voucher.discountType === 'PERCENT' ? `${voucher.discountValue}%` : formatCurrency(voucher.discountValue)}</td>
                      <td><span className={`workspace-status ${voucher.isActive ? 'status-active' : 'status-suspended'}`}>{voucher.isActive ? 'ACTIVE' : 'NONAKTIF'}</span></td>
                      <td>{formatDate(voucher.startAt)}<small>{formatDate(voucher.endAt)}</small></td>
                    </tr>
                  ))}
                  {vouchers.length === 0 && <tr><td colSpan={5}>Belum ada voucher untuk event ini.</td></tr>}
                </tbody>
              </table>
            </div>
            {events.length > 0 ? (
              <form className="workspace-form-grid" onSubmit={createVoucher}>
                <label>Kode voucher
                  <input
                    value={voucherCode}
                    onChange={(event) => {
                      setVoucherCode(event.target.value)
                      event.currentTarget.setCustomValidity('')
                    }}
                    onInvalid={(event) => {
                      const input = event.currentTarget
                      if (input.validity.valueMissing) {
                        input.setCustomValidity('Kode voucher wajib diisi.')
                      } else if (input.validity.tooShort) {
                        input.setCustomValidity('Kode voucher minimal 3 karakter.')
                      } else if (input.validity.patternMismatch) {
                        input.setCustomValidity('Kode voucher hanya boleh berisi huruf, angka, tanda hubung, atau garis bawah.')
                      } else {
                        input.setCustomValidity('')
                      }
                    }}
                    minLength={3}
                    maxLength={32}
                    pattern="[A-Za-z0-9_-]+"
                    title="Kode voucher 3 sampai 32 karakter, hanya huruf, angka, tanda hubung, atau garis bawah."
                    required
                  />
                </label>
                <label>Event
                  <select
                    value={activeVoucherEventId}
                    onChange={(event) => {
                      setVoucherEventId(event.target.value)
                      event.currentTarget.setCustomValidity('')
                    }}
                    onInvalid={(event) => {
                      event.currentTarget.setCustomValidity('Event wajib dipilih.')
                    }}
                    required
                  >
                    {events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
                  </select>
                </label>
                <label>Jenis diskon
                  <select
                    value={discountType}
                    onChange={(event) => {
                      setDiscountType(event.target.value as typeof discountType)
                      setDiscountValue('')
                    }}
                    required
                  >
                    <option value="PERCENT">Persentase</option><option value="FIXED">Nominal rupiah</option>
                  </select>
                </label>
                <label>
                  {discountType === 'PERCENT' ? 'Nilai diskon (%)' : 'Nilai diskon (Rp)'}
                  <input
                    type="number"
                    min={1}
                    max={discountType === 'PERCENT' ? 100 : undefined}
                    placeholder={discountType === 'PERCENT' ? 'Contoh: 10' : 'Contoh: 10000'}
                    value={discountValue}
                    onChange={(event) => {
                      setDiscountValue(event.target.value)
                      event.currentTarget.setCustomValidity('')
                    }}
                    onInvalid={(event) => {
                      const input = event.currentTarget
                      if (input.validity.valueMissing) {
                        input.setCustomValidity('Nilai diskon wajib diisi.')
                      } else if (input.validity.rangeUnderflow) {
                        input.setCustomValidity('Nilai diskon minimal 1.')
                      } else if (input.validity.rangeOverflow) {
                        input.setCustomValidity('Nilai diskon persentase maksimal 100%.')
                      } else {
                        input.setCustomValidity('')
                      }
                    }}
                    required
                  />
                </label>
                <label>Mulai
                  <input
                    type="datetime-local"
                    value={voucherStartAt}
                    onChange={(event) => {
                      setVoucherStartAt(event.target.value)
                      event.currentTarget.setCustomValidity('')
                    }}
                    onInvalid={(event) => {
                      const input = event.currentTarget
                      input.setCustomValidity(
                        input.validity.valueMissing ? 'Tanggal mulai wajib diisi.' : 'Tanggal mulai tidak valid.',
                      )
                    }}
                    required
                  />
                </label>
                <label>Berakhir
                  <input
                    type="datetime-local"
                    value={voucherEndAt}
                    onChange={(event) => {
                      setVoucherEndAt(event.target.value)
                      event.currentTarget.setCustomValidity('')
                    }}
                    onInvalid={(event) => {
                      const input = event.currentTarget
                      input.setCustomValidity(
                        input.validity.valueMissing ? 'Tanggal berakhir wajib diisi.' : 'Tanggal berakhir tidak valid.',
                      )
                    }}
                    required
                  />
                </label>
                <button className="workspace-button workspace-button-primary" type="submit" disabled={saving}>{saving ? 'Membuat voucher...' : 'Buat voucher'}</button>
              </form>
            ) : (
              <p className="workspace-hint">Buat event terlebih dahulu sebelum menambahkan voucher.</p>
            )}
          </section>}
        </>
      )}
    </>
  )
}

type GateWorkspaceProps = {
  events: GateEvent[]
  selectedEventId: string
  setSelectedEventId: (id: string) => void
  stats: GateStats | null
  setGateStats: (stats: GateStats | null) => void
  scanResult: ScanResult | null
  setScanResult: (result: ScanResult | null) => void
  loading: boolean
  error: string
  onReload: () => void
}

function GateWorkspace({
  events,
  selectedEventId,
  setSelectedEventId,
  stats,
  setGateStats,
  scanResult,
  setScanResult,
  loading,
  error,
  onReload,
}: GateWorkspaceProps) {
  const [ticketCode, setTicketCode] = useState('')
  const [scanning, setScanning] = useState(false)
  const [scanError, setScanError] = useState('')

  const submitScan = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedEventId) return
    setScanning(true)
    setScanError('')
    setScanResult(null)
    try {
      const response = await apiClient.post<ApiResponse<ScanResult>>('/gate/scan-manual', {
        eventId: selectedEventId,
        ticketCode: ticketCode.trim().toUpperCase(),
      })
      setScanResult(response.data.data)
      setTicketCode('')
      onReload()
    } catch (cause) {
      setScanError(getErrorMessage(cause))
    } finally {
      setScanning(false)
    }
  }

  const resultLabels: Record<ScanResult['result'], string> = {
    VALID: 'Tiket valid. Pemegang dapat masuk.',
    ALREADY_USED: 'Tiket sudah pernah digunakan.',
    INVALID: 'Kode tiket tidak ditemukan.',
    WRONG_EVENT: 'Tiket ini bukan untuk event yang dipilih.',
    CANCELLED: 'Tiket telah dibatalkan.',
  }

  return (
    <>
      <header className="workspace-page-heading" id="overview">
        <div>
          <span className="workspace-eyebrow">VALIDASI MASUK</span>
          <h1>Pemeriksaan tiket</h1>
          <p>Hanya event yang ditugaskan kepada akun Gate Officer ini yang dapat diperiksa.</p>
        </div>
      </header>
      {loading && <p className="workspace-message" role="status">Memuat event penugasan...</p>}
      {error && <div className="workspace-alert workspace-alert-error" role="alert">{error}</div>}
      {scanError && <div className="workspace-alert workspace-alert-error" role="alert">{scanError}</div>}
      {!loading && events.length === 0 && (
        <div className="workspace-empty-panel">
          <h2>Belum ada event yang ditugaskan</h2>
          <p>Minta Event Manager menambahkan akun ini ke event yang akan dijaga.</p>
        </div>
      )}
      {events.length > 0 && (
        <section className="workspace-gate-layout" id="gate">
          <div className="workspace-panel">
            <div className="workspace-section-heading">
              <div><span className="workspace-eyebrow">PENUGASAN</span><h2>Pilih event</h2></div>
            </div>
            <div className="workspace-event-list">
              {events.map((event) => (
                <button
                  key={event.id}
                  type="button"
                  className={`workspace-event-choice${selectedEventId === event.id ? ' is-selected' : ''}`}
                  onClick={() => {
                    setSelectedEventId(event.id)
                    setGateStats(null)
                    setScanResult(null)
                  }}
                >
                  <strong>{event.title}</strong>
                  <span>{event.venueName} · {formatDate(event.startAt)}</span>
                  <small>{event.status}</small>
                </button>
              ))}
            </div>
            {stats && (
              <div className="workspace-gate-stats">
                <div><span>Sudah masuk</span><strong>{stats.checkedIn}</strong></div>
                <div><span>Sisa tiket</span><strong>{stats.remaining}</strong></div>
                <div><span>Total valid</span><strong>{stats.totalTickets}</strong></div>
              </div>
            )}
          </div>
          <div className="workspace-panel workspace-scan-panel">
            <span className="workspace-eyebrow">INPUT MANUAL</span>
            <h2>Periksa kode tiket</h2>
            <p>Gunakan kode tiket jika QR tidak dapat dipindai.</p>
            <form className="workspace-scan-form" onSubmit={submitScan}>
              <label htmlFor="gate-ticket-code">Kode tiket</label>
              <input
                id="gate-ticket-code"
                autoComplete="off"
                value={ticketCode}
                onChange={(event) => setTicketCode(event.target.value.toUpperCase())}
                placeholder="ETX-XXXXXXXX"
                pattern="ETX-[A-Z0-9]{8}"
                maxLength={12}
                required
              />
              <button className="workspace-button workspace-button-primary" type="submit" disabled={scanning || !selectedEventId}>
                {scanning ? 'Memeriksa...' : 'Validasi tiket'}
              </button>
            </form>
            {scanResult && (
              <div className={`workspace-scan-result result-${scanResult.result.toLowerCase()}`} role="status" aria-live="polite">
                <strong>{resultLabels[scanResult.result]}</strong>
                {scanResult.ticketCode && <span>{scanResult.ticketCode} · {scanResult.categoryName}</span>}
                {scanResult.holderName && <span>Atas nama {scanResult.holderName}</span>}
                {scanResult.usedAt && <span>Digunakan {formatDate(scanResult.usedAt)}{scanResult.previousOfficer ? ` oleh ${scanResult.previousOfficer}` : ''}</span>}
              </div>
            )}
          </div>
        </section>
      )}
    </>
  )
}
