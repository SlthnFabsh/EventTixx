import { Fragment, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { DataState, DetailGrid, Notice, StatusPill, Toolbar, WorkspaceHeading, WorkspacePage } from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { hasPermission } from '../../features/auth/auth-session'
import type { AdminOrganizer, BankAccount, OrganizerStatus, PageResult } from '../../features/workspace/types'
import { useApiQuery } from '../../features/workspace/use-api-query'
import { formatDate, patchData } from '../../features/workspace/workspace-api'

const statusFilters: { value: string; label: string }[] = [
  { value: '', label: 'Semua status' },
  { value: 'PENDING', label: 'Menunggu verifikasi' },
  { value: 'VERIFIED', label: 'Terverifikasi' },
  { value: 'SUSPENDED', label: 'Ditangguhkan' },
]

export function AdminOrganizersPage() {
  const { user } = useAuth()
  const [status, setStatus] = useState('PENDING')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  const listPath = `/admin/organizers?page=${page}&limit=10${status ? `&status=${status}` : ''}${query ? `&q=${encodeURIComponent(query)}` : ''}`
  const listQuery = useApiQuery<PageResult<AdminOrganizer>>(listPath)
  const detailQuery = useApiQuery<AdminOrganizer>(selectedId ? `/admin/organizers/${selectedId}` : null)

  if (!hasPermission(user, 'organizer.view_all')) {
    return <Navigate to="/workspace" replace />
  }

  const organizers = listQuery.data?.items ?? []
  const pagination = listQuery.data?.pagination
  const detail = detailQuery.data

  const refresh = () => {
    listQuery.reload()
    if (selectedId) detailQuery.reload()
  }

  const setOrganizerStatus = async (organizerId: string, nextStatus: OrganizerStatus) => {
    setActionError('')
    setNotice('')
    try {
      await patchData<AdminOrganizer>(`/admin/organizers/${organizerId}`, { status: nextStatus })
      setNotice(`Status organizer diubah menjadi ${nextStatus}.`)
      refresh()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    }
  }

  const reviewBankAccount = async (organizerId: string, account: BankAccount, nextStatus: 'VERIFIED' | 'REJECTED') => {
    setActionError('')
    setNotice('')
    try {
      await patchData<BankAccount>(
        `/admin/organizers/${organizerId}/bank-accounts/${account.id}`,
        { status: nextStatus },
      )
      setNotice(`Rekening ${account.bankName} ${nextStatus === 'VERIFIED' ? 'diverifikasi' : 'ditolak'}.`)
      refresh()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    }
  }

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="VERIFIKASI MITRA"
        title="Organizer"
        description="Tinjau organizer baru dan verifikasi rekening sebelum pencairan dapat diproses."
      />

      <section className="workspace-panel">
        <Toolbar>
          <label>
            Status
            <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); setSelectedId('') }}>
              {statusFilters.map((filter) => (
                <option key={filter.value} value={filter.value}>{filter.label}</option>
              ))}
            </select>
          </label>
          <label>
            Cari
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nama, slug, atau email"
            />
          </label>
          <button className="workspace-button" type="button" onClick={() => { setQuery(search.trim()); setPage(1); setSelectedId('') }}>
            Terapkan
          </button>
          {query && (
            <button className="workspace-text-button" type="button" onClick={() => { setSearch(''); setQuery(''); setPage(1); setSelectedId('') }}>
              Reset
            </button>
          )}
        </Toolbar>

        <DataState loading={listQuery.loading} error={listQuery.error}>
          <div className="workspace-table-wrap">
            <table className="workspace-table">
              <thead>
                <tr><th>Organizer</th><th>Kontak</th><th>Status</th><th>Event</th><th>Anggota</th><th>Dibuat</th><th>Aksi</th></tr>
              </thead>
              <tbody>
                {organizers.map((organizer) => (
                  <Fragment key={organizer.id}>
                    <tr>
                      <td>{organizer.name}<small>{organizer.slug}</small></td>
                      <td>{organizer.contactEmail ?? '—'}<small>{organizer.contactPhone ?? ''}</small></td>
                      <td><StatusPill status={organizer.status} /></td>
                      <td>{organizer._count.events}</td>
                      <td>{organizer._count.members ?? 0}</td>
                      <td>{formatDate(organizer.createdAt)}</td>
                      <td>
                        <button className="workspace-text-button" type="button" onClick={() => setSelectedId(organizer.id)}>
                          {selectedId === organizer.id ? 'Sedang dibuka' : 'Lihat detail'}
                        </button>
                      </td>
                    </tr>
                    {selectedId === organizer.id && (
                      <tr>
                        <td colSpan={7}>
                          <DataState loading={detailQuery.loading} error={detailQuery.error} empty={!detail}>
                            {detail && (
                              <section className="workspace-panel">
                                <div className="workspace-section-heading">
                                  <div>
                                    <span className="workspace-eyebrow">DETAIL ORGANIZER</span>
                                    <h2>{detail.name}</h2>
                                    <p>{detail.slug}</p>
                                  </div>
                                  <StatusPill status={detail.status} />
                                </div>

                                <DetailGrid>
                                  <div><span>Email kontak</span><strong>{detail.contactEmail ?? '—'}</strong></div>
                                  <div><span>Telepon kontak</span><strong>{detail.contactPhone ?? '—'}</strong></div>
                                  <div><span>Diverifikasi</span><strong>{detail.verifiedAt ? formatDate(detail.verifiedAt) : 'Belum'}</strong></div>
                                  <div><span>Jumlah event</span><strong>{detail._count.events}</strong></div>
                                  <div><span>Jumlah order</span><strong>{detail._count.orders ?? 0}</strong></div>
                                  <div><span>Diverifikasi oleh</span><strong>{detail.verifiedBy?.name ?? '—'}</strong></div>
                                </DetailGrid>

                                {detail.description && <p className="workspace-hint">{detail.description}</p>}

                                <div className="workspace-row-actions">
                                  {hasPermission(user, 'organizer.verify') && (
                                    <>
                                      {detail.status !== 'VERIFIED' && (
                                        <button className="workspace-button workspace-button-primary" type="button" onClick={() => void setOrganizerStatus(detail.id, 'VERIFIED')}>
                                          Verifikasi organizer
                                        </button>
                                      )}
                                      {detail.status !== 'SUSPENDED' && (
                                        <button className="workspace-button workspace-danger-button" type="button" onClick={() => void setOrganizerStatus(detail.id, 'SUSPENDED')}>
                                          Tangguhkan
                                        </button>
                                      )}
                                      {detail.status === 'SUSPENDED' && (
                                        <button className="workspace-button" type="button" onClick={() => void setOrganizerStatus(detail.id, 'PENDING')}>
                                          Kembalikan ke pending
                                        </button>
                                      )}
                                    </>
                                  )}
                                </div>

                                <div className="workspace-section-heading">
                                  <div>
                                    <span className="workspace-eyebrow">REKENING</span>
                                    <h3>Rekening bank</h3>
                                  </div>
                                </div>
                                <div className="workspace-table-wrap">
                                  <table className="workspace-table">
                                    <thead>
                                      <tr><th>Bank</th><th>Nomor</th><th>Pemilik</th><th>Status</th><th>Utama</th><th>Aksi</th></tr>
                                    </thead>
                                    <tbody>
                                      {(detail.bankAccounts ?? []).map((account) => (
                                        <tr key={account.id}>
                                          <td>{account.bankName}<small>{account.bankCode}</small></td>
                                          <td>{account.accountNumber}</td>
                                          <td>{account.accountHolderName}</td>
                                          <td><StatusPill status={account.status} /></td>
                                          <td>{account.isPrimary ? 'Ya' : '—'}</td>
                                          <td>
                                            {hasPermission(user, 'bank_account.verify') && account.status === 'PENDING' && (
                                              <div className="workspace-row-actions">
                                                <button className="workspace-text-button" type="button" onClick={() => void reviewBankAccount(detail.id, account, 'VERIFIED')}>
                                                  Verifikasi
                                                </button>
                                                <button className="workspace-text-button workspace-danger-button" type="button" onClick={() => void reviewBankAccount(detail.id, account, 'REJECTED')}>
                                                  Tolak
                                                </button>
                                              </div>
                                            )}
                                          </td>
                                        </tr>
                                      ))}
                                      {(detail.bankAccounts ?? []).length === 0 && (
                                        <tr><td colSpan={6}>Organizer belum menambahkan rekening.</td></tr>
                                      )}
                                    </tbody>
                                  </table>
                                </div>

                                <div className="workspace-section-heading">
                                  <div>
                                    <span className="workspace-eyebrow">TIM</span>
                                    <h3>Anggota</h3>
                                  </div>
                                </div>
                                <div className="workspace-table-wrap">
                                  <table className="workspace-table">
                                    <thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Status akun</th></tr></thead>
                                    <tbody>
                                      {(detail.members ?? []).map((member) => (
                                        <tr key={member.userId}>
                                          <td>{member.user.name}</td>
                                          <td>{member.user.email}</td>
                                          <td>{member.memberRole}</td>
                                          <td><StatusPill status={member.user.status} /></td>
                                        </tr>
                                      ))}
                                      {(detail.members ?? []).length === 0 && <tr><td colSpan={4}>Belum ada anggota.</td></tr>}
                                    </tbody>
                                  </table>
                                </div>
                              </section>
                            )}
                          </DataState>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
                {organizers.length === 0 && <tr><td colSpan={7}>Belum ada organizer yang cocok dengan filter.</td></tr>}
              </tbody>
            </table>
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="workspace-pagination">
              <button className="workspace-text-button" type="button" disabled={page <= 1} onClick={() => { setSelectedId(''); setPage(page - 1) }}>
                Sebelumnya
              </button>
              <span>Halaman {pagination.page} dari {pagination.totalPages}</span>
              <button className="workspace-text-button" type="button" disabled={page >= pagination.totalPages} onClick={() => { setSelectedId(''); setPage(page + 1) }}>
                Berikutnya
              </button>
            </div>
          )}
        </DataState>

        <Notice message={actionError} tone="error" />
        <Notice message={notice} />
      </section>

    </WorkspacePage>
  )
}
