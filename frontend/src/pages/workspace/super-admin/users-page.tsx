import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../../api/client'
import { PlusIcon } from '../../../components/icons'
import { WorkspacePagination } from '../../../components/workspace-pagination'
import { WorkspaceSelect, type WorkspaceSelectOption } from '../../../components/workspace-select'
import { StatusPill } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { AdminUser, PageResult } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { deleteData, formatDate, patchData, postData } from '../../../features/workspace/workspace-api'
import {
  OrganizerEmptyState,
  OrganizerErrorState,
  OrganizerPageHeader,
  OrganizerPanelLoading,
} from '../event-organizer/ui-components'
import {
  eoAlertErrorClass,
  eoAlertSuccessClass,
  eoButtonPrimary,
  eoButtonSecondary,
  eoCardClass,
  eoCardFootClass,
  eoCardListClass,
  eoCardMetaClass,
  eoCardTitleClass,
  eoCellStrongClass,
  eoCellSubClass,
  eoFormActionsClass,
  eoFormGridClass,
  eoFormHintClass,
  eoFormInputClass,
  eoFormLabelClass,
  eoPageClass,
  eoPanelBodyClass,
  eoPanelClass,
  eoPanelDescClass,
  eoPanelHeadClass,
  eoPanelTitleClass,
  eoTableClass,
  eoTableWrapClass,
  eoTextLinkClass,
} from '../event-organizer/ui'
import { roleLabels } from './shared'

const PAGE_SIZE = 10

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
const roleOptions: WorkspaceSelectOption[] = [
  { value: '', label: 'Semua role' },
  ...roleFilters.map((option) => ({ value: option, label: roleLabels[option] ?? option })),
]
const statusOptions: WorkspaceSelectOption[] = [
  { value: '', label: 'Semua status' },
  { value: 'ACTIVE', label: 'Aktif' },
  { value: 'SUSPENDED', label: 'Ditangguhkan' },
]

const pageActionClass = `${eoButtonPrimary} whitespace-nowrap [@media(max-width:760px)]:w-full`
const toolbarClass =
  'flex flex-wrap items-center justify-between gap-3 px-5 py-4 [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:py-[14px]'
const searchClass = 'relative max-w-[360px] flex-[1_1_260px] [@media(max-width:760px)]:max-w-none'
const searchIconClass = 'pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-subtle'
const searchInputClass =
  'min-h-11 w-full rounded-[8px] border border-[#d6e0ec] bg-white py-0 pr-3 pl-9 text-xs text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'
const toolbarRightClass = 'flex flex-wrap items-center gap-2 [@media(max-width:760px)]:w-full'
const panelMessageClass =
  'm-0 flex items-center gap-2 bg-[#f8fafc] px-5 py-3 text-xs leading-[1.5] text-subtle [@media(max-width:760px)]:px-4'
const spinnerClass = 'h-4 w-4 flex-none animate-spin text-brand-deep motion-reduce:animate-none'
const errorWrapClass = 'px-5 py-4 [@media(max-width:760px)]:px-4'
const paginationClass =
  'flex flex-wrap items-center justify-between gap-3 border-t border-line-light px-5 py-[14px] text-[11px] text-subtle [@media(max-width:760px)]:flex-col [@media(max-width:760px)]:items-start [@media(max-width:760px)]:px-4'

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

  useEffect(() => {
    const nextQuery = search.trim()
    if (nextQuery === query) return
    const timer = window.setTimeout(() => {
      setQuery(nextQuery)
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [search, query])

  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
  if (role) params.set('role', role)
  if (status) params.set('status', status)
  if (query) params.set('q', query)
  const listQuery = useApiQuery<PageResult<AdminUser>>(`/admin/users?${params.toString()}`)

  if (!hasPermission(user, 'user.manage')) {
    return <Navigate to="/workspace" replace />
  }

  const list = listQuery.data
  const users = list?.items ?? []
  const pagination = list?.pagination
  const initialLoading = listQuery.loading && !list
  const reloading = listQuery.loading && Boolean(list)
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

  const deleteUser = async (target: AdminUser) => {
    if (target.id === user?.id) return
    if (
      !window.confirm(
        `Hapus akun ${target.name} (${target.email}) secara permanen? Tindakan ini tidak dapat dibatalkan.`,
      )
    ) {
      return
    }
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await deleteData(`/admin/users/${target.id}`)
      setNotice(`Akun ${target.name} berhasil dihapus.`)
      if (editing?.id === target.id) closeForm()
      listQuery.reload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={eoPageClass}>
      <OrganizerPageHeader
        title="User Management"
        description="Kelola akun staff, customer, role, dan status aktif pengguna platform."
        action={
          <button type="button" className={pageActionClass} onClick={openCreate}>
            <PlusIcon />
            Tambah user
          </button>
        }
      />

      {notice && (
        <p className={eoAlertSuccessClass} role="status">
          {notice}
        </p>
      )}
      {actionError && (
        <p className={eoAlertErrorClass} role="alert">
          {actionError}
        </p>
      )}

      {formOpen && (
        <section className={eoPanelClass}>
          <div className={eoPanelHeadClass}>
            <div>
              <h2 className={eoPanelTitleClass}>{editing ? 'Edit user' : 'Tambah user'}</h2>
              <p className={eoPanelDescClass}>
                {editing
                  ? isSelf
                    ? 'Anda dapat mengubah profil dan password akun sendiri.'
                    : 'Perbarui profil, role, status, atau password user.'
                  : 'Buat akun staff baru. Role yang tersedia adalah Event Organizer dan Gate Officer.'}
              </p>
            </div>
            <button type="button" className={eoButtonSecondary} onClick={closeForm}>
              Tutup
            </button>
          </div>
          <form className={eoPanelBodyClass} onSubmit={(event) => void submitForm(event)}>
            <div className={eoFormGridClass}>
              <label className={eoFormLabelClass}>
                Nama lengkap
                <input
                  value={form.name}
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                  className={eoFormInputClass}
                />
              </label>
              <label className={eoFormLabelClass}>
                Email
                <input
                  type="email"
                  value={form.email}
                  onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                  required
                  autoComplete="email"
                  className={eoFormInputClass}
                />
              </label>
              <label className={eoFormLabelClass}>
                Nomor telepon
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                  pattern="[0-9+]{8,20}"
                  placeholder="08xxxxxxxxxx"
                  autoComplete="tel"
                  className={eoFormInputClass}
                />
              </label>
              <label className={eoFormLabelClass}>
                {editing ? 'Password baru' : 'Password'}
                <input
                  type="password"
                  value={form.password}
                  onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                  required={!editing}
                  minLength={8}
                  maxLength={100}
                  placeholder={editing ? 'Kosongkan jika tidak diubah' : 'Minimal 8 karakter'}
                  autoComplete="new-password"
                  className={eoFormInputClass}
                />
              </label>
              <label className={eoFormLabelClass}>
                Role
                <select
                  value={form.role}
                  onChange={(event) => setForm((current) => ({ ...current, role: event.target.value }))}
                  disabled={isSelf}
                  className={eoFormInputClass}
                >
                  {(editing ? roleFilters : staffRoleOptions).map((option) => (
                    <option key={option} value={option}>
                      {roleLabels[option] ?? option}
                    </option>
                  ))}
                </select>
              </label>
              {editing && (
                <label className={eoFormLabelClass}>
                  Status akun
                  <select
                    value={form.status}
                    onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
                    disabled={isSelf}
                    className={eoFormInputClass}
                  >
                    <option value="ACTIVE">Aktif</option>
                    <option value="SUSPENDED">Ditangguhkan</option>
                  </select>
                </label>
              )}
            </div>

            {isSelf && (
              <p className={eoFormHintClass}>
                Role dan status akun sendiri tidak dapat diubah dari halaman ini.
              </p>
            )}
            {formError && (
              <p className={eoAlertErrorClass} role="alert">
                {formError}
              </p>
            )}

            <div className={eoFormActionsClass}>
              <button type="button" className={eoButtonSecondary} onClick={closeForm}>
                Batal
              </button>
              <button type="submit" className={eoButtonPrimary} disabled={saving}>
                {saving ? (
                  'Menyimpan...'
                ) : editing ? (
                  'Simpan perubahan'
                ) : (
                  <>
                    <PlusIcon />
                    Buat user
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className={eoPanelClass}>
        <div className={toolbarClass}>
          <div className={searchClass}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
              className={searchIconClass}
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari nama, email, atau telepon"
              aria-label="Cari pengguna"
              className={searchInputClass}
            />
          </div>
          <div className={toolbarRightClass}>
            <WorkspaceSelect
              value={role}
              options={roleOptions}
              onChange={(nextRole) => {
                setRole(nextRole)
                setPage(1)
              }}
              ariaLabel="Filter role pengguna"
            />
            <WorkspaceSelect
              value={status}
              options={statusOptions}
              onChange={(nextStatus) => {
                setStatus(nextStatus)
                setPage(1)
              }}
              ariaLabel="Filter status pengguna"
            />
          </div>
        </div>

        {listQuery.error && !listQuery.loading && (
          <div className={errorWrapClass}>
            <OrganizerErrorState message={listQuery.error} onRetry={listQuery.reload} />
          </div>
        )}

        {reloading && (
          <p className={panelMessageClass} role="status">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={spinnerClass}>
              <path d="M12 3a9 9 0 1 0 9 9" strokeLinecap="round" />
            </svg>
            Memuat ulang daftar pengguna...
          </p>
        )}

        {initialLoading && <OrganizerPanelLoading message="Memuat daftar pengguna..." />}

        {!initialLoading && !listQuery.error && users.length === 0 && (
          <OrganizerEmptyState
            title="Tidak ada pengguna"
            description="Belum ada pengguna yang cocok dengan filter ini."
          />
        )}

        {!initialLoading && !listQuery.error && users.length > 0 && (
          <>
            <div className={eoTableWrapClass}>
              <table className={eoTableClass}>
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
                      <td>
                        <strong className={eoCellStrongClass}>{item.name}</strong>
                        <small className={eoCellSubClass}>{item.email}</small>
                        {item.phone && <small className={eoCellSubClass}>{item.phone}</small>}
                      </td>
                      <td>{roleLabels[item.role] ?? item.role}</td>
                      <td>
                        <StatusPill status={item.status} />
                      </td>
                      <td>{item.pointBalance.toLocaleString('id-ID')}</td>
                      <td>{formatDate(item.createdAt)}</td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            className={eoTextLinkClass}
                            onClick={() => openEdit(item)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className={`${eoTextLinkClass} disabled:cursor-not-allowed disabled:opacity-55`}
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
                          <button
                            type="button"
                            className={`${eoTextLinkClass} min-h-11 px-2 text-[#a63d42] disabled:cursor-not-allowed disabled:opacity-55`}
                            disabled={saving || item.id === user?.id}
                            title={item.id === user?.id ? 'Tidak dapat menghapus akun sendiri' : undefined}
                            aria-label={`Hapus akun ${item.name}`}
                            onClick={() => void deleteUser(item)}
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={eoCardListClass}>
              {users.map((item) => (
                <article key={item.id} className={eoCardClass}>
                  <div className="flex items-start justify-between gap-3">
                    <div className={eoCardTitleClass}>
                      <strong>{item.name}</strong>
                      <span>{item.email}</span>
                      {item.phone && <span>{item.phone}</span>}
                    </div>
                    <StatusPill status={item.status} />
                  </div>
                  <div className={eoCardMetaClass}>
                    <span>{roleLabels[item.role] ?? item.role}</span>
                    <span>·</span>
                    <span>{item.pointBalance.toLocaleString('id-ID')} poin</span>
                  </div>
                  <div className={eoCardFootClass}>
                    <span>Terdaftar {formatDate(item.createdAt)}</span>
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      <button
                        type="button"
                        className={eoTextLinkClass}
                        onClick={() => openEdit(item)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className={`${eoTextLinkClass} disabled:cursor-not-allowed disabled:opacity-55`}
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
                      <button
                        type="button"
                        className={`${eoTextLinkClass} min-h-11 px-2 text-[#a63d42] disabled:cursor-not-allowed disabled:opacity-55`}
                        disabled={saving || item.id === user?.id}
                        title={item.id === user?.id ? 'Tidak dapat menghapus akun sendiri' : undefined}
                        aria-label={`Hapus akun ${item.name}`}
                        onClick={() => void deleteUser(item)}
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {pagination && (
              <div className={paginationClass}>
                <span>
                  Menampilkan {(pagination.page - 1) * PAGE_SIZE + 1}-
                  {Math.min(pagination.page * PAGE_SIZE, pagination.total)} dari{' '}
                  {pagination.total.toLocaleString('id-ID')} pengguna
                </span>
                <WorkspacePagination
                  page={pagination.page}
                  totalPages={pagination.totalPages}
                  ariaLabel="Navigasi halaman pengguna"
                  onPage={setPage}
                />
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
