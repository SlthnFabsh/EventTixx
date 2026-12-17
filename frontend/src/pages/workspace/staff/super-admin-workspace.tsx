import { useState, type FormEvent } from 'react'
import { apiClient, getErrorMessage, type ApiResponse } from '../../../api/client'
import { useAuth } from '../../../features/auth/auth-hook'
import { wsAlertError, wsAlertSuccess, wsButtonPrimary, wsEmpty, wsMessage, wsTextButton } from '../events/shared'
import {
  formatCurrency,
  formatDate,
  roleLabels,
  statusPillClass,
  type AdminData,
  type ManagedUser,
  wsFormGridClass,
  wsHeadingClass,
  wsHeadingTextClass,
  wsHeadingTitleClass,
  wsListClass,
  wsListRowClass,
  wsMetricsClass,
  wsMetricClass,
  wsPanelClass,
  wsPermissionClass,
  wsPermissionGridClass,
  wsPricingCalloutClass,
  wsRoleDescriptionClass,
  wsRoleSelectClass,
  wsRowActionsClass,
  wsSectionHeadingClass,
  wsTableClass,
  wsTableWrapClass,
  wsTwoColumnClass,
  wsUserChipClass,
} from './shared'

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

export function SuperAdminWorkspace({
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
  const [staffRole, setStaffRole] = useState<'EVENT_ORGANIZER' | 'GATE_OFFICER'>('EVENT_ORGANIZER')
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
      <header className={wsHeadingClass} id="overview">
        <div>
          <span>PUSAT KENDALI</span>
          <h1 className={wsHeadingTitleClass}>Ringkasan sistem</h1>
          <p className={wsHeadingTextClass}>Kelola akses staf dan pantau transaksi. Event organizer diterbitkan setelah review admin.</p>
        </div>
        <span className={wsUserChipClass}>{user?.email}</span>
      </header>

      {loading && <p className={wsMessage} role="status">Memuat data operasional...</p>}
      {error && <div className={wsAlertError} role="alert">{error}</div>}
      {actionError && <div className={wsAlertError} role="alert">{actionError}</div>}
      {notice && <div className={wsAlertSuccess} role="status">{notice}</div>}

      {data?.dashboard && (
        <section className={wsMetricsClass} aria-label="Ringkasan transaksi">
          <article className={wsMetricClass}>
            <span>Total pendapatan</span>
            <strong>{formatCurrency(data.dashboard.totalRevenue)}</strong>
            <small>Order berstatus PAID</small>
          </article>
          <article className={wsMetricClass}>
            <span>Order lunas</span>
            <strong>{paidOrders}</strong>
            <small>{data.dashboard.orderCounts.PENDING ?? 0} menunggu pembayaran</small>
          </article>
          <article className={wsMetricClass}>
            <span>Tiket terjual</span>
            <strong>{data.dashboard.ticketsSold}</strong>
            <small>Tiket aktif dan sudah digunakan</small>
          </article>
          {data.users && <article className={wsMetricClass}>
            <span>Akun terpantau</span>
            <strong>{data.users.pagination.total}</strong>
            <small>Seluruh role</small>
          </article>}
        </section>
      )}

      {data?.users && (
        <section className={wsPanelClass} id="users">
          <div className={wsSectionHeadingClass}>
            <div>
              <span>AKSES SISTEM</span>
              <h2>Pengguna dan akun staff</h2>
              <p>Akun Event Organizer dan Gate Officer dibuat oleh Super Admin.</p>
            </div>
          </div>
          <form className={wsFormGridClass} onSubmit={createStaff}>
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
                <option value="EVENT_ORGANIZER">Event Organizer</option>
                <option value="GATE_OFFICER">Gate Officer</option>
              </select>
            </label>
            <button className={wsButtonPrimary} type="submit" disabled={saving}>
              {saving ? 'Membuat akun...' : 'Buat akun staff'}
            </button>
          </form>
          <div className={wsTableWrapClass}>
            <table className={wsTableClass}>
              <thead><tr><th>Nama</th><th>Email</th><th>Role</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                {visibleUsers.map((staff) => (
                  <tr key={staff.id}>
                    <td>{staff.name}</td>
                    <td>{staff.email}</td>
                    <td>{roleLabels[staff.role] ?? staff.role}</td>
                    <td><span className={statusPillClass(staff.status)}>{staff.status}</span></td>
                    <td>
                      <button
                        className={wsTextButton}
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
        <section className={wsPanelClass} id="roles">
          <div className={wsSectionHeadingClass}>
            <div>
              <span>OTORISASI</span>
              <h2>Role dan permission</h2>
              <p>Hak akses API tetap divalidasi backend pada setiap permintaan.</p>
            </div>
            <label className={wsRoleSelectClass}>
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
              <p className={wsRoleDescriptionClass}>
                {selectedRole.description || 'Tidak ada deskripsi.'} · {selectedRole._count.users} akun
              </p>
              <div className={wsPermissionGridClass}>
                {visiblePermissions.map((permission) => {
                  const checked = (roleDrafts[selectedRole.id] ?? []).includes(permission.code)
                  return (
                    <label key={permission.code} className={wsPermissionClass}>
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
              <button className={wsButtonPrimary} type="button" disabled={saving} onClick={() => void saveRolePermissions()}>
                {saving ? 'Menyimpan...' : 'Simpan permission'}
              </button>
            </>
          )}
        </section>
      )}

      {data?.orders && (
        <section className={wsPanelClass} id="orders">
          <div className={wsSectionHeadingClass}>
            <div>
              <span>MONITORING</span>
              <h2>Transaksi terbaru</h2>
              <p>Informasi transaksi hanya untuk pemantauan, tidak ada aksi approve atau reject.</p>
            </div>
          </div>
          <div className={wsTableWrapClass}>
            <table className={wsTableClass}>
              <thead><tr><th>Kode order</th><th>Pembeli</th><th>Event</th><th>Total</th><th>Status</th><th>Dibuat</th></tr></thead>
              <tbody>
                {visibleOrders.map((order) => (
                  <tr key={order.id}>
                    <td>{order.orderCode}</td><td>{order.buyerName}<small>{order.buyerEmail}</small></td>
                    <td>{order.event.title}</td><td>{formatCurrency(order.totalAmount)}</td>
                    <td><span className={statusPillClass(order.status)}>{order.status}</span></td>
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
        <section className={wsTwoColumnClass}>
          {data.emailLogs && <div className={wsPanelClass} id="email-logs">
            <div className={wsSectionHeadingClass}>
              <div><span>PENGIRIMAN</span><h2>Email log</h2></div>
            </div>
            <div className={wsListClass}>
              {visibleEmailLogs.map((log) => (
                <article className={wsListRowClass} key={log.id}>
                  <div><strong>{log.subject}</strong><span>{log.toEmail} · {log.type}</span><small>{formatDate(log.createdAt)}</small></div>
                  <div className={wsRowActionsClass}>
                    <span className={statusPillClass(log.status)}>{log.status}</span>
                    {log.status === 'FAILED' && (
                      <button className={wsTextButton} type="button" onClick={() => void resendEmail(log.id)}>Kirim ulang</button>
                    )}
                  </div>
                </article>
              ))}
              {visibleEmailLogs.length === 0 && <p className={wsEmpty}>Belum ada catatan email.</p>}
            </div>
          </div>}
          {data.auditLogs && <div className={wsPanelClass} id="audit-logs">
            <div className={wsSectionHeadingClass}>
              <div><span>JEJAK AKSI</span><h2>Audit log</h2></div>
            </div>
            <div className={wsListClass}>
              {visibleAuditLogs.map((log) => (
                <article className={wsListRowClass} key={log.id}>
                  <div><strong>{log.action}</strong><span>{log.entity}{log.entityId ? ` · ${log.entityId}` : ''}</span><small>{log.actor?.name ?? 'Sistem'} · {formatDate(log.createdAt)}</small></div>
                </article>
              ))}
              {visibleAuditLogs.length === 0 && <p className={wsEmpty}>Belum ada catatan audit.</p>}
            </div>
          </div>}
        </section>
      )}

      {user?.role === 'SUPER_ADMIN' && <section className={wsPricingCalloutClass}>
        <div>
          <span>BIAYA PLATFORM</span>
          <h2>Komisi marketplace</h2>
          <p>Komisi 3% diambil dari harga tiket setelah voucher. Pembeli tidak dikenakan biaya tambahan.</p>
        </div>
      </section>}
    </>
  )
}
