import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../../api/client'
import { DataState, Notice, StatusPill, WorkspaceHeading, WorkspacePage } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { AdminUser, PageResult } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatDate, patchData, postData } from '../../../features/workspace/workspace-api'
import {
  roleLabels,
  SaCard,
  SaCardHead,
  SaField,
  SaFilters,
  SaPagination,
  saButtonPrimary,
  saButtonQuiet,
  saCellStrongClass,
  saFieldGrowClass,
  saFilterActionsClass,
  saFormActionsClass,
  saFormHintClass,
  saTableClass,
  saTableLinkClass,
  saTableWrapClass,
} from './shared'

const formGridClass =
  'grid grid-cols-3 gap-[14px] px-5 pb-5 pt-[18px] [@media(max-width:680px)]:grid-cols-1'

type UserFormState = {
  name: string
  email: string
  phone: string
  password: string
  role: string
  status: string
}

const blankForm: UserFormState = {
  name: '',
  email: '',
  phone: '',
  password: '',
  role: 'EVENT_ORGANIZER',
  status: 'ACTIVE',
}

const roleFilters = ['SUPER_ADMIN', 'EVENT_ORGANIZER', 'GATE_OFFICER', 'CUSTOMER']
const staffRoleOptions = ['EVENT_ORGANIZER', 'GATE_OFFICER']

export function SuperAdminUsersPage() {
  const { user } = useAuth()
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<AdminUser | null>(null)
  const [form, setForm] = useState<UserFormState>(blankForm)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  const params = new URLSearchParams({ page: String(page), limit: '10' })
  if (role) params.set('role', role)
  if (status) params.set('status', status)
  if (query) params.set('q', query)
  const listQuery = useApiQuery<PageResult<AdminUser>>(`/admin/users?${params.toString()}`)

  if (!hasPermission(user, 'user.manage')) {
    return <Navigate to="/workspace" replace />
  }

  const list = listQuery.data
  const users = list?.items ?? []
  const isSelf = Boolean(editing && editing.id === user?.id)

  const openCreate = () => {
    setEditing(null)
    setForm(blankForm)
    setFormError('')
    setActionError('')
    setNotice('')
    setFormOpen(true)
  }

  const openEdit = (target: AdminUser) => {
    setEditing(target)
    setForm({
      name: target.name,
      email: target.email,
      phone: target.phone ?? '',
      password: '',
      role: target.role,
      status: target.status,
    })
    setFormError('')
    setActionError('')
    setNotice('')
    setFormOpen(true)
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditing(null)
    setFormError('')
  }

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setQuery(search.trim())
    setPage(1)
  }

  const resetFilters = () => {
    setRole('')
    setStatus('')
    setSearch('')
    setQuery('')
    setPage(1)
  }

  const submitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    setNotice('')
    setActionError('')
    try {
      if (!editing) {
        const created = await postData<AdminUser>('/admin/users', {
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
          password: form.password,
          role: form.role,
        })
        setNotice(`User ${created.name} berhasil ditambahkan.`)
        closeForm()
      } else {
        const payload: Record<string, unknown> = {}
        if (form.name.trim() !== editing.name) payload.name = form.name.trim()
        if (form.email.trim().toLowerCase() !== editing.email) {
          payload.email = form.email.trim().toLowerCase()
        }
        const phoneValue = form.phone.trim() || null
        if (phoneValue !== editing.phone) payload.phone = phoneValue
        if (!isSelf && form.role !== editing.role) payload.role = form.role
        if (!isSelf && form.status !== editing.status) payload.status = form.status
        if (form.password.trim()) payload.password = form.password
        if (Object.keys(payload).length === 0) {
          setNotice('Tidak ada perubahan yang perlu disimpan.')
        } else {
          await patchData<AdminUser>(`/admin/users/${editing.id}`, payload)
          setNotice(`Data ${form.name.trim()} berhasil diperbarui.`)
        }
        closeForm()
      }
      listQuery.reload()
    } catch (cause) {
      setFormError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const toggleStatus = async (target: AdminUser) => {
    if (target.id === user?.id) return
    const nextStatus = target.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await patchData<AdminUser>(`/admin/users/${target.id}`, { status: nextStatus })
      setNotice(
        nextStatus === 'ACTIVE'
          ? `Akun ${target.name} berhasil diaktifkan.`
          : `Akun ${target.name} berhasil dinonaktifkan.`,
      )
      if (editing?.id === target.id) setEditing(null)
      listQuery.reload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="MANAJEMEN PENGGUNA"
        title="User Management"
        description="Kelola akun staff, customer, role, dan status aktif pengguna platform."
        aside={
          <button type="button" className={saButtonPrimary} onClick={openCreate}>
            Tambah user
          </button>
        }
      />

      <Notice message={notice} />
      <Notice message={actionError} tone="error" />

      {formOpen && (
        <SaCard className="mb-[2px]">
          <SaCardHead
            title={editing ? 'Edit user' : 'Tambah user'}
            description={
              editing
                ? isSelf
                  ? 'Anda dapat mengubah profil dan password akun sendiri.'
                  : 'Perbarui profil, role, status, atau password user.'
                : 'Buat akun staff baru. Role yang tersedia adalah Event Organizer dan Gate Officer.'
            }
            action={
              <button type="button" className={saButtonQuiet} onClick={closeForm}>
                Tutup
              </button>
            }
          />
          <form className={formGridClass} onSubmit={(event) => void submitForm(event)}>
            <SaField label="Nama lengkap">
              <input
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                required
                minLength={2}
                maxLength={100}
                autoComplete="name"
              />
            </SaField>
            <SaField label="Email">
              <input
                type="email"
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                required
                autoComplete="email"
              />
            </SaField>
            <SaField label="Nomor telepon">
              <input
                type="tel"
                value={form.phone}
                onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                pattern="[0-9+]{8,20}"
                placeholder="08xxxxxxxxxx"
                autoComplete="tel"
              />
            </SaField>
            <SaField label={editing ? 'Password baru' : 'Password'}>
              <input
                type="password"
                value={form.password}
                onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                required={!editing}
                minLength={8}
                maxLength={100}
                placeholder={editing ? 'Kosongkan jika tidak diubah' : 'Minimal 8 karakter'}
                autoComplete="new-password"
              />
            </SaField>
            <SaField label="Role">
              <select
                value={form.role}
                onChange={(event) => setForm((current) => ({ ...current, role: event.target.value }))}
                disabled={isSelf}
              >
                {(editing ? roleFilters : staffRoleOptions).map((option) => (
                  <option key={option} value={option}>
                    {roleLabels[option] ?? option}
                  </option>
                ))}
              </select>
            </SaField>
            {editing && (
              <SaField label="Status akun">
                <select
                  value={form.status}
                  onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
                  disabled={isSelf}
                >
                  <option value="ACTIVE">Aktif</option>
                  <option value="SUSPENDED">Ditangguhkan</option>
                </select>
              </SaField>
            )}
            <div className={saFormActionsClass}>
              <button type="button" className={saButtonQuiet} onClick={closeForm}>
                Batal
              </button>
              <button type="submit" className={saButtonPrimary} disabled={saving}>
                {saving ? 'Menyimpan...' : editing ? 'Simpan perubahan' : 'Buat user'}
              </button>
            </div>
          </form>
          {isSelf && (
            <p className={saFormHintClass}>Role dan status akun sendiri tidak dapat diubah dari halaman ini.</p>
          )}
          <Notice message={formError} tone="error" />
        </SaCard>
      )}

      <SaCard>
        <SaCardHead
          title="Daftar pengguna"
          description={list ? `${list.pagination.total.toLocaleString('id-ID')} pengguna sesuai filter.` : 'Semua pengguna platform.'}
        />
        <SaFilters onSubmit={applyFilters} label="Filter pengguna">
          <SaField label="Role">
            <select value={role} onChange={(event) => setRole(event.target.value)}>
              <option value="">Semua role</option>
              {roleFilters.map((option) => (
                <option key={option} value={option}>
                  {roleLabels[option] ?? option}
                </option>
              ))}
            </select>
          </SaField>
          <SaField label="Status">
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">Semua status</option>
              <option value="ACTIVE">Aktif</option>
              <option value="SUSPENDED">Ditangguhkan</option>
            </select>
          </SaField>
          <SaField label="Cari" className={saFieldGrowClass}>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nama, email, atau telepon"
            />
          </SaField>
          <div className={saFilterActionsClass}>
            <button type="submit" className={saButtonPrimary}>
              Terapkan
            </button>
            {(role || status || query) && (
              <button type="button" className={saButtonQuiet} onClick={resetFilters}>
                Reset
              </button>
            )}
          </div>
        </SaFilters>

        <DataState
          loading={listQuery.loading}
          error={listQuery.error}
          empty={users.length === 0}
          emptyText="Tidak ada pengguna pada filter ini."
        >
          <div className={saTableWrapClass}>
            <table className={saTableClass}>
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Poin</th>
                  <th>Terdaftar</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {users.map((item) => (
                  <tr key={item.id}>
                    <td data-label="Nama">
                      <strong className={saCellStrongClass}>{item.name}</strong>
                      <small>{item.email}</small>
                      {item.phone && <small>{item.phone}</small>}
                    </td>
                    <td data-label="Role">{roleLabels[item.role] ?? item.role}</td>
                    <td data-label="Status">
                      <StatusPill status={item.status} />
                    </td>
                    <td data-label="Poin">{item.pointBalance.toLocaleString('id-ID')}</td>
                    <td data-label="Terdaftar">{formatDate(item.createdAt)}</td>
                    <td data-label="Aksi">
                      <div>
                        <button
                          type="button"
                          className={saTableLinkClass}
                          onClick={() => openEdit(item)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className={saTableLinkClass}
                          disabled={saving || item.id === user?.id}
                          title={
                            item.id === user?.id
                              ? 'Tidak dapat menonaktifkan akun sendiri'
                              : undefined
                          }
                          onClick={() => void toggleStatus(item)}
                        >
                          {item.status === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataState>

        {users.length > 0 && list && (
          <SaPagination
            page={list.pagination.page}
            totalPages={list.pagination.totalPages}
            total={list.pagination.total}
            onPage={setPage}
          />
        )}
      </SaCard>
    </WorkspacePage>
  )
}
