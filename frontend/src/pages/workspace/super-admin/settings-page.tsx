import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../../api/client'
import { DataState, DetailGrid, Notice, WorkspaceHeading, WorkspacePage } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { AdminPermission, AdminRole, SystemInfo } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { patchData } from '../../../features/workspace/workspace-api'
import { roleLabels, SaCard, SaCardHead, SaField, SaStatCard } from './shared'

export function SuperAdminSettingsPage() {
  const { user, updateUser } = useAuth()
  const canViewSystem = hasPermission(user, 'report.view_all')
  const canManageRoles = hasPermission(user, 'role.manage')
  const canManagePermissions = hasPermission(user, 'permission.manage')
  const canEditRoles = canManageRoles && canManagePermissions

  const systemQuery = useApiQuery<SystemInfo>(canViewSystem ? '/admin/system-info' : null)
  const rolesQuery = useApiQuery<AdminRole[]>(canEditRoles ? '/admin/roles' : null)
  const permissionsQuery = useApiQuery<AdminPermission[]>(canEditRoles ? '/admin/permissions' : null)

  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null)
  const [drafts, setDrafts] = useState<Record<number, string[]>>({})
  const [descriptions, setDescriptions] = useState<Record<number, string>>({})
  const [saving, setSaving] = useState(false)
  const [roleError, setRoleError] = useState('')
  const [roleNotice, setRoleNotice] = useState('')

  useEffect(() => {
    const roles = rolesQuery.data
    if (!roles) return
    setSelectedRoleId((current) => current ?? roles[0]?.id ?? null)
    setDrafts(
      Object.fromEntries(
        roles.map((role) => [role.id, role.permissions.map(({ permission }) => permission.code)]),
      ),
    )
    setDescriptions(Object.fromEntries(roles.map((role) => [role.id, role.description ?? ''])))
  }, [rolesQuery.data])

  if (!canViewSystem) {
    return <Navigate to="/workspace" replace />
  }

  const info = systemQuery.data
  const roles = rolesQuery.data ?? []
  const permissions = permissionsQuery.data ?? []
  const selectedRole = roles.find((role) => role.id === selectedRoleId) ?? null
  const selectedCodes = selectedRole ? drafts[selectedRole.id] ?? [] : []

  const setRoleDrafts = (roleId: number, update: (current: string[]) => string[]) => {
    setDrafts((current) => ({ ...current, [roleId]: update(current[roleId] ?? []) }))
  }

  const togglePermission = (code: string) => {
    if (!selectedRole) return
    setRoleDrafts(selectedRole.id, (current) =>
      current.includes(code) ? current.filter((item) => item !== code) : [...current, code],
    )
  }

  const resetRoleForm = () => {
    if (!selectedRole) return
    setDrafts((current) => ({
      ...current,
      [selectedRole.id]: selectedRole.permissions.map(({ permission }) => permission.code),
    }))
    setDescriptions((current) => ({ ...current, [selectedRole.id]: selectedRole.description ?? '' }))
    setRoleError('')
    setRoleNotice('')
  }

  const saveRole = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedRole) return
    const codes = drafts[selectedRole.id] ?? []
    const description = (descriptions[selectedRole.id] ?? '').trim()
    setSaving(true)
    setRoleError('')
    setRoleNotice('')
    try {
      await patchData<AdminRole>(`/admin/roles/${selectedRole.id}`, {
        description: description || null,
        permissionCodes: codes,
      })
      if (user && selectedRole.name === user.role) {
        updateUser({ ...user, permissions: codes })
      }
      setRoleNotice(`Role ${roleLabels[selectedRole.name] ?? selectedRole.name} berhasil diperbarui.`)
      rolesQuery.reload()
    } catch (cause) {
      setRoleError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="KONFIGURASI"
        title="Settings"
        description="Informasi aplikasi, status gateway pembayaran, konfigurasi sistem, keamanan akun, dan hak akses role."
        aside={
          <Link to="/workspace/audit-logs" className="sa-btn sa-btn-outline">
            Lihat audit logs
          </Link>
        }
      />

      <DataState
        loading={systemQuery.loading}
        error={systemQuery.error}
        empty={!info}
        emptyText="Informasi sistem belum tersedia."
      >
        {info && (
          <>
            <div className="sa-stats-grid">
              <SaStatCard
                label="Environment"
                value={info.application.environment}
                hint={`Versi ${info.application.version}`}
                tone="blue"
              />
              <SaStatCard
                label="Database"
                value={info.database.status === 'up' ? 'Terhubung' : 'Gangguan'}
                hint={info.database.provider}
                tone={info.database.status === 'up' ? 'green' : 'amber'}
              />
              <SaStatCard
                label="Payment Gateway"
                value={info.paymentGateway.configured ? 'Terkonfigurasi' : 'Belum lengkap'}
                hint={`${info.paymentGateway.provider} ${info.paymentGateway.environment}`}
                tone={info.paymentGateway.configured ? 'green' : 'amber'}
              />
              <SaStatCard
                label="Email"
                value={info.email.configured ? 'Aktif' : 'Belum lengkap'}
                hint={info.email.from}
                tone={info.email.configured ? 'green' : 'slate'}
              />
            </div>

            <div className="sa-settings-grid">
              <SaCard id="application-identity">
                <SaCardHead
                  title="Identitas aplikasi"
                  description="Nilai berikut dibaca dari konfigurasi server aplikasi."
                />
                <DetailGrid>
                  <div><span>Nama aplikasi</span><strong>{info.application.name}</strong></div>
                  <div><span>Versi</span><strong>{info.application.version}</strong></div>
                  <div><span>Environment</span><strong>{info.application.environment}</strong></div>
                  <div><span>Zona waktu</span><strong>{info.application.timezone}</strong></div>
                  <div><span>API prefix</span><strong>{info.application.apiPrefix}</strong></div>
                  <div><span>URL aplikasi</span><strong>{info.application.appUrl}</strong></div>
                </DetailGrid>
                <p className="sa-form-hint">
                  Untuk mengubah identitas aplikasi, perbarui variabel environment di server lalu restart backend.
                </p>
              </SaCard>

              <SaCard id="payment-gateway">
                <SaCardHead
                  title="Payment gateway"
                  description="Hanya metadata status yang ditampilkan. Kunci rahasia tidak pernah dikirim ke browser."
                  action={
                    <Link to="/workspace/payments" className="sa-text-link">
                      Payment Management
                    </Link>
                  }
                />
                <DetailGrid>
                  <div><span>Provider</span><strong>{info.paymentGateway.provider}</strong></div>
                  <div><span>Environment</span><strong>{info.paymentGateway.environment}</strong></div>
                  <div>
                    <span>Status konfigurasi</span>
                    <strong>{info.paymentGateway.configured ? 'Lengkap' : 'Belum lengkap'}</strong>
                  </div>
                  <div>
                    <span>Server key</span>
                    <strong>{info.paymentGateway.serverKeyConfigured ? 'Tersedia' : 'Belum diatur'}</strong>
                  </div>
                  <div>
                    <span>Client key</span>
                    <strong>{info.paymentGateway.clientKeyConfigured ? 'Tersedia' : 'Belum diatur'}</strong>
                  </div>
                  <div><span>Webhook path</span><strong>{info.paymentGateway.webhookPath}</strong></div>
                </DetailGrid>
                <p className="sa-form-hint">
                  Perubahan kredensial gateway dilakukan melalui environment server. Status pembayaran diperbarui otomatis oleh webhook.
                </p>
              </SaCard>
            </div>

            <div className="sa-settings-grid">
              <SaCard id="system-configuration">
                <SaCardHead
                  title="Konfigurasi sistem"
                  description="Ringkasan layanan backend dan data yang tersimpan."
                />
                <DetailGrid>
                  <div><span>Database</span><strong>{info.database.provider}</strong></div>
                  <div><span>Status database</span><strong>{info.database.status === 'up' ? 'Terhubung' : 'Gangguan'}</strong></div>
                  <div><span>SMTP host</span><strong>{info.email.host ?? 'Belum diatur'}</strong></div>
                  <div><span>SMTP port</span><strong>{info.email.port}</strong></div>
                  <div><span>Email pengirim</span><strong>{info.email.from}</strong></div>
                  <div><span>Email aktif</span><strong>{info.email.configured ? 'Ya' : 'Tidak'}</strong></div>
                  <div><span>Total user</span><strong>{info.counts.users.toLocaleString('id-ID')}</strong></div>
                  <div><span>Total event</span><strong>{info.counts.events.toLocaleString('id-ID')}</strong></div>
                  <div><span>Total order</span><strong>{info.counts.orders.toLocaleString('id-ID')}</strong></div>
                  <div><span>Total pembayaran</span><strong>{info.counts.payments.toLocaleString('id-ID')}</strong></div>
                </DetailGrid>
              </SaCard>

              <SaCard id="account-security">
                <SaCardHead
                  title="Keamanan dan akun"
                  description="Akses cepat ke pengaturan keamanan dan jejak aktivitas."
                />
                <div className="sa-link-list">
                  <Link to="/workspace/keamanan" className="sa-link-row">
                    <span>
                      <strong>Keamanan akun</strong>
                      <small>Perbarui password akun {user?.email}.</small>
                    </span>
                    <span aria-hidden="true">Buka</span>
                  </Link>
                  <Link to="/workspace/audit-logs" className="sa-link-row">
                    <span>
                      <strong>Audit logs</strong>
                      <small>Lihat aktivitas seluruh pengguna dan admin.</small>
                    </span>
                    <span aria-hidden="true">Buka</span>
                  </Link>
                  <Link to="/workspace/platform-fee" className="sa-link-row">
                    <span>
                      <strong>Biaya platform</strong>
                      <small>Atur biaya layanan checkout dan komisi global.</small>
                    </span>
                    <span aria-hidden="true">Buka</span>
                  </Link>
                </div>
                <p className="sa-form-hint">
                  Sesi aktif: {user?.name} ({user?.email}). Gunakan tombol Keluar di sidebar untuk mengakhiri sesi.
                </p>
              </SaCard>
            </div>
          </>
        )}
      </DataState>

      {canEditRoles ? (
        <SaCard id="roles-permissions">
          <SaCardHead
            title="Role dan permission"
            description="Atur hak akses tiap role. Backend tetap memvalidasi permission pada setiap permintaan."
          />
          <DataState
            loading={rolesQuery.loading || permissionsQuery.loading}
            error={rolesQuery.error || permissionsQuery.error}
            empty={Boolean(rolesQuery.data) && roles.length === 0}
            emptyText="Belum ada role yang terdaftar."
          >
            {selectedRole && (
              <form className="sa-role-editor" onSubmit={(event) => void saveRole(event)}>
                <div className="sa-role-toolbar">
                  <SaField label="Role yang dikelola">
                    <select
                      value={selectedRole.id}
                      onChange={(event) => {
                        setSelectedRoleId(Number(event.target.value))
                        setRoleError('')
                        setRoleNotice('')
                      }}
                    >
                      {roles.map((role) => (
                        <option key={role.id} value={role.id}>
                          {roleLabels[role.name] ?? role.name} ({role._count.users} akun)
                        </option>
                      ))}
                    </select>
                  </SaField>
                  <SaField label="Deskripsi role" className="sa-field-grow">
                    <input
                      value={descriptions[selectedRole.id] ?? ''}
                      onChange={(event) =>
                        setDescriptions((current) => ({ ...current, [selectedRole.id]: event.target.value }))
                      }
                      maxLength={500}
                      placeholder="Deskripsi singkat role"
                    />
                  </SaField>
                </div>
                <p className="sa-form-hint">
                  {selectedRole._count.users} akun memakai role ini. Jumlah permission terpilih: {selectedCodes.length} dari {permissions.length}.
                </p>
                <fieldset className="sa-permission-fieldset">
                  <legend>Permission</legend>
                  <div className="sa-permission-grid">
                    {permissions.map((permission) => {
                      const checked = selectedCodes.includes(permission.code)
                      return (
                        <label
                          key={permission.code}
                          className={`sa-permission${checked ? ' is-checked' : ''}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePermission(permission.code)}
                          />
                          <span>
                            <strong>{permission.code}</strong>
                            <small>{permission.description || 'Tanpa deskripsi.'}</small>
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </fieldset>
                {selectedRole.name === user?.role && (
                  <p className="sa-form-hint">
                    Anda sedang mengubah role akun sendiri. Perubahan permission dapat langsung mengubah menu yang tersedia.
                  </p>
                )}
                <div className="sa-form-actions">
                  <button type="button" className="sa-btn sa-btn-quiet" onClick={resetRoleForm} disabled={saving}>
                    Batalkan perubahan
                  </button>
                  <button type="submit" className="sa-btn sa-btn-primary" disabled={saving}>
                    {saving ? 'Menyimpan...' : 'Simpan role'}
                  </button>
                </div>
                <Notice message={roleError} tone="error" />
                <Notice message={roleNotice} />
              </form>
            )}
          </DataState>
        </SaCard>
      ) : (
        <SaCard>
          <SaCardHead
            title="Role dan permission"
            description="Akun Anda tidak memiliki izin role.manage dan permission.manage untuk mengubah role."
          />
        </SaCard>
      )}
    </WorkspacePage>
  )
}
