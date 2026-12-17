import { Fragment, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { DataState, DetailGrid, DetailItem, Notice, StatusPill, Toolbar, WorkspaceHeading, WorkspacePage } from '../../components/workspace-ui'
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

const panelClass =
  'min-w-0 scroll-mt-[126px] rounded-[8px] border border-line bg-white p-[22px] shadow-[0_1px_3px_rgba(0,0,0,0.03)] [@media(max-width:680px)]:p-4'
const sectionHeadingClass = 'mb-[18px]'
const sectionTitleClass = 'my-1 text-[17px] font-semibold tracking-[-0.01em] text-brand-navy'
const tableWrapClass = 'w-full overflow-x-auto'
const tableClass =
  'w-full border-collapse text-left text-[11px] [@media(max-width:680px)]:min-w-[650px]'
const thClass =
  'whitespace-nowrap border-b border-[#edf1f5] px-[10px] py-3 align-middle text-[10px] font-[750] text-subtle'
const tdClass = 'border-b border-[#edf1f5] px-[10px] py-3 align-middle text-secondary'
const smallClass = 'mt-1 block text-[10px] text-subtle'
const rowActionsClass = 'flex flex-wrap items-center justify-end gap-2'
const textButtonClass =
  'cursor-pointer border-0 bg-transparent px-1 py-[7px] text-[11px] font-[750] text-brand-deep hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
const dangerTextButtonClass =
  'cursor-pointer border-0 bg-[#a63d42] px-1 py-[7px] text-[11px] font-[750] text-white hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
const buttonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-line bg-white px-[14px] text-xs font-[650] text-secondary no-underline transition-[background-color,border-color,color] duration-150 hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
const primaryButtonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-[#2877a8] bg-[#2877a8] px-[14px] text-xs font-[650] text-white no-underline transition-[background-color,border-color,color] duration-150 hover:border-[#1f658f] hover:bg-[#1f658f] hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
const dangerButtonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-[#a63d42] bg-[#a63d42] px-[14px] text-xs font-[650] text-white no-underline transition-[background-color,border-color,color] duration-150 hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
const hintClass =
  'm-0 rounded-[6px] bg-[#edf5fd] px-[14px] py-3 text-xs leading-[1.5] text-[#345b7e]'
const paginationClass =
  'mt-[14px] flex items-center justify-end gap-3 text-[11px] text-subtle'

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

      <section className={panelClass}>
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
          <button className={buttonClass} type="button" onClick={() => { setQuery(search.trim()); setPage(1); setSelectedId('') }}>
            Terapkan
          </button>
          {query && (
            <button className={textButtonClass} type="button" onClick={() => { setSearch(''); setQuery(''); setPage(1); setSelectedId('') }}>
              Reset
            </button>
          )}
        </Toolbar>

        <DataState loading={listQuery.loading} error={listQuery.error}>
          <div className={tableWrapClass}>
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Organizer</th>
                  <th className={thClass}>Kontak</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass}>Event</th>
                  <th className={thClass}>Anggota</th>
                  <th className={thClass}>Dibuat</th>
                  <th className={thClass}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {organizers.map((organizer) => (
                  <Fragment key={organizer.id}>
                  <tr>
                    <td className={tdClass}>
                      {organizer.name}
                      <small className={smallClass}>{organizer.slug}</small>
                    </td>
                    <td className={tdClass}>
                      {organizer.contactEmail ?? '—'}
                      <small className={smallClass}>{organizer.contactPhone ?? ''}</small>
                    </td>
                    <td className={tdClass}><StatusPill status={organizer.status} /></td>
                    <td className={tdClass}>{organizer._count.events}</td>
                    <td className={tdClass}>{organizer._count.members ?? 0}</td>
                    <td className={tdClass}>{formatDate(organizer.createdAt)}</td>
                    <td className={tdClass}>
                      <button
                        className={textButtonClass}
                        type="button"
                        aria-expanded={selectedId === organizer.id}
                        onClick={() => setSelectedId((current) => current === organizer.id ? '' : organizer.id)}
                      >
                        {selectedId === organizer.id ? 'Sedang dibuka' : 'Lihat detail'}
                      </button>
                    </td>
                  </tr>
                  {selectedId === organizer.id && (
                    <tr>
                      <td className="p-3" colSpan={7}>
                        <DataState
                          loading={detailQuery.loading || detail?.id !== organizer.id}
                          error={detail?.id === organizer.id ? detailQuery.error : ''}
                          empty={!detail || detail.id !== organizer.id}
                        >
                          {detail?.id === organizer.id && (
                            <section className={panelClass}>
                              <div className={sectionHeadingClass}>
                                <div>
                                  <span>DETAIL ORGANIZER</span>
                                  <h2 className={sectionTitleClass}>{detail.name}</h2>
                                  <p className="m-0 text-[13px] font-normal leading-[1.5] text-subtle">{detail.slug}</p>
                                </div>
                                <StatusPill status={detail.status} />
                              </div>
                              <DetailGrid>
                                <DetailItem label="Email kontak">{detail.contactEmail ?? '—'}</DetailItem>
                                <DetailItem label="Telepon kontak">{detail.contactPhone ?? '—'}</DetailItem>
                                <DetailItem label="Diverifikasi">{detail.verifiedAt ? formatDate(detail.verifiedAt) : 'Belum'}</DetailItem>
                                <DetailItem label="Jumlah event">{detail._count.events}</DetailItem>
                                <DetailItem label="Jumlah order">{detail._count.orders ?? 0}</DetailItem>
                                <DetailItem label="Diverifikasi oleh">{detail.verifiedBy?.name ?? '—'}</DetailItem>
                              </DetailGrid>
                              {detail.description && <p className={hintClass}>{detail.description}</p>}
                              <div className={rowActionsClass}>
                                {hasPermission(user, 'organizer.verify') && (
                                  <>
                                    {detail.status !== 'VERIFIED' && (
                                      <button className={primaryButtonClass} type="button" onClick={() => void setOrganizerStatus(detail.id, 'VERIFIED')}>
                                        Verifikasi organizer
                                      </button>
                                    )}
                                    {detail.status !== 'SUSPENDED' && (
                                      <button className={dangerButtonClass} type="button" onClick={() => void setOrganizerStatus(detail.id, 'SUSPENDED')}>
                                        Tangguhkan
                                      </button>
                                    )}
                                    {detail.status === 'SUSPENDED' && (
                                      <button className={buttonClass} type="button" onClick={() => void setOrganizerStatus(detail.id, 'PENDING')}>
                                        Kembalikan ke pending
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                              <div className={sectionHeadingClass}>
                                <div>
                                  <span>REKENING</span>
                                  <h3 className="my-[1em] text-[1.17em] font-bold">Rekening bank</h3>
                                </div>
                              </div>
                              <div className={tableWrapClass}>
                                <table className={tableClass}>
                                  <thead>
                                    <tr>
                                      <th className={thClass}>Bank</th>
                                      <th className={thClass}>Nomor</th>
                                      <th className={thClass}>Pemilik</th>
                                      <th className={thClass}>Status</th>
                                      <th className={thClass}>Utama</th>
                                      <th className={thClass}>Aksi</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {(detail.bankAccounts ?? []).map((account) => (
                                      <tr key={account.id}>
                                        <td className={tdClass}>{account.bankName}<small className={smallClass}>{account.bankCode}</small></td>
                                        <td className={tdClass}>{account.accountNumber}</td>
                                        <td className={tdClass}>{account.accountHolderName}</td>
                                        <td className={tdClass}><StatusPill status={account.status} /></td>
                                        <td className={tdClass}>{account.isPrimary ? 'Ya' : '—'}</td>
                                        <td className={tdClass}>
                                          {hasPermission(user, 'bank_account.verify') && account.status === 'PENDING' && (
                                            <div className={rowActionsClass}>
                                              <button className={textButtonClass} type="button" onClick={() => void reviewBankAccount(detail.id, account, 'VERIFIED')}>
                                                Verifikasi
                                              </button>
                                              <button className={dangerTextButtonClass} type="button" onClick={() => void reviewBankAccount(detail.id, account, 'REJECTED')}>
                                                Tolak
                                              </button>
                                            </div>
                                          )}
                                        </td>
                                      </tr>
                                    ))}
                                    {(detail.bankAccounts ?? []).length === 0 && (
                                      <tr><td className={tdClass} colSpan={6}>Organizer belum menambahkan rekening.</td></tr>
                                    )}
                                  </tbody>
                                </table>
                              </div>
                              <div className={sectionHeadingClass}>
                                <div>
                                  <span>TIM</span>
                                  <h3 className="my-[1em] text-[1.17em] font-bold">Anggota</h3>
                                </div>
                              </div>
                              <div className={tableWrapClass}>
                                <table className={tableClass}>
                                  <thead>
                                    <tr>
                                      <th className={thClass}>Nama</th>
                                      <th className={thClass}>Email</th>
                                      <th className={thClass}>Peran</th>
                                      <th className={thClass}>Status akun</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {(detail.members ?? []).map((member) => (
                                      <tr key={member.userId}>
                                        <td className={tdClass}>{member.user.name}</td>
                                        <td className={tdClass}>{member.user.email}</td>
                                        <td className={tdClass}>{member.memberRole}</td>
                                        <td className={tdClass}><StatusPill status={member.user.status} /></td>
                                      </tr>
                                    ))}
                                    {(detail.members ?? []).length === 0 && (
                                      <tr><td className={tdClass} colSpan={4}>Belum ada anggota.</td></tr>
                                    )}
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
                {organizers.length === 0 && (
                  <tr>
                    <td className={tdClass} colSpan={7}>Belum ada organizer yang cocok dengan filter.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className={paginationClass}>
              <button className={textButtonClass} type="button" disabled={page <= 1} onClick={() => { setSelectedId(''); setPage(page - 1) }}>
                Sebelumnya
              </button>
              <span>Halaman {pagination.page} dari {pagination.totalPages}</span>
              <button className={textButtonClass} type="button" disabled={page >= pagination.totalPages} onClick={() => { setSelectedId(''); setPage(page + 1) }}>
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
