import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { ArrowRightIcon } from '../../components/icons'
import { WorkspacePagination } from '../../components/workspace-pagination'
import { WorkspaceSelect, type WorkspaceSelectOption } from '../../components/workspace-select'
import { StatusPill } from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { hasPermission } from '../../features/auth/auth-session'
import type { AdminOrganizer, BankAccount, OrganizerStatus, PageResult } from '../../features/workspace/types'
import { useApiQuery } from '../../features/workspace/use-api-query'
import { formatDate, patchData } from '../../features/workspace/workspace-api'
import {
  OrganizerDetailGrid,
  OrganizerDetailItem,
  OrganizerEmptyState,
  OrganizerErrorState,
  OrganizerPageHeader,
  OrganizerPanelLoading,
} from './event-organizer/ui-components'
import {
  eoAlertErrorClass,
  eoAlertSuccessClass,
  eoButtonDanger,
  eoButtonPrimary,
  eoButtonSecondary,
  eoCardClass,
  eoCardFootClass,
  eoCardListClass,
  eoCardMetaClass,
  eoCardTitleClass,
  eoCellStrongClass,
  eoCellSubClass,
  eoDangerTextButtonClass,
  eoFormActionsClass,
  eoHintClass,
  eoPageClass,
  eoPanelBodyClass,
  eoPanelClass,
  eoPanelDescClass,
  eoPanelHeadClass,
  eoPanelTitleClass,
  eoTableClass,
  eoTableWrapClass,
  eoTextLinkClass,
} from './event-organizer/ui'

const PAGE_SIZE = 10

const statusOptions: WorkspaceSelectOption[] = [
  { value: '', label: 'Semua status' },
  { value: 'PENDING', label: 'Menunggu verifikasi' },
  { value: 'VERIFIED', label: 'Terverifikasi' },
  { value: 'SUSPENDED', label: 'Ditangguhkan' },
]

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
const detailHeadActionsClass =
  'flex flex-none items-center gap-2 [@media(max-width:680px)]:w-full [@media(max-width:680px)]:justify-between'
const detailSectionClass = 'grid gap-4 border-t border-line-light pt-4'
const detailSectionTitleClass = 'm-0 text-[13px] font-[650] tracking-[-0.01em] text-brand-navy'
const detailSectionDescClass = 'mb-0 mt-1 text-[11px] leading-[1.45] text-subtle'
const detailTableWrapClass =
  'overflow-x-auto rounded-[8px] border border-line-light [@media(max-width:760px)]:hidden'
const detailCardListClass = 'hidden [@media(max-width:760px)]:grid [@media(max-width:760px)]:gap-3'
const detailActionTextClass = `${eoTextLinkClass} disabled:cursor-not-allowed disabled:opacity-55`
const paginationClass =
  'flex flex-wrap items-center justify-between gap-3 border-t border-line-light px-5 py-[14px] text-[11px] text-subtle [@media(max-width:760px)]:flex-col [@media(max-width:760px)]:items-start [@media(max-width:760px)]:px-4'

const scrollToPanel = (panel: HTMLElement | null) => {
  if (!panel) return
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  panel.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
}

export function AdminOrganizersPage() {
  const { user } = useAuth()
  const [status, setStatus] = useState('PENDING')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState('')
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const detailPanelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!selectedId) return
    scrollToPanel(detailPanelRef.current)
  }, [selectedId])

  useEffect(() => {
    const nextQuery = search.trim()
    if (nextQuery === query) return
    const timer = window.setTimeout(() => {
      setQuery(nextQuery)
      setPage(1)
      setSelectedId('')
      setActionError('')
    }, 300)
    return () => window.clearTimeout(timer)
  }, [search, query])

  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
  if (status) params.set('status', status)
  if (query) params.set('q', query)
  const listPath = `/admin/organizers?${params.toString()}`
  const listQuery = useApiQuery<PageResult<AdminOrganizer>>(listPath)
  const detailQuery = useApiQuery<AdminOrganizer>(selectedId ? `/admin/organizers/${selectedId}` : null)

  if (!hasPermission(user, 'organizer.view_all')) {
    return <Navigate to="/workspace" replace />
  }

  const list = listQuery.data
  const organizers = list?.items ?? []
  const pagination = list?.pagination
  const initialLoading = listQuery.loading && !list
  const reloading = listQuery.loading && Boolean(list)
  const detail = detailQuery.data
  const detailMatches = Boolean(selectedId && detail?.id === selectedId)
  const selectedSummary = organizers.find((organizer) => organizer.id === selectedId)

  const closeDetail = () => {
    setSelectedId('')
    setActionError('')
  }

  const openOrganizer = (organizer: AdminOrganizer) => {
    const alreadyOpen = selectedId === organizer.id
    setSelectedId(organizer.id)
    setActionError('')
    setNotice('')
    if (alreadyOpen) {
      window.requestAnimationFrame(() => scrollToPanel(detailPanelRef.current))
    }
  }

  const changeStatus = (nextStatus: string) => {
    setStatus(nextStatus)
    setPage(1)
    closeDetail()
  }

  const changePage = (nextPage: number) => {
    setPage(nextPage)
    closeDetail()
  }

  const refresh = () => {
    listQuery.reload()
    if (selectedId) detailQuery.reload()
  }

  const setOrganizerStatus = async (organizerId: string, nextStatus: OrganizerStatus) => {
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await patchData<AdminOrganizer>(`/admin/organizers/${organizerId}`, { status: nextStatus })
      setNotice(`Status organizer diubah menjadi ${nextStatus}.`)
      listQuery.reload()
      if (status && nextStatus !== status) {
        setSelectedId('')
      } else {
        detailQuery.reload()
      }
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const reviewBankAccount = async (
    organizerId: string,
    account: BankAccount,
    nextStatus: 'VERIFIED' | 'REJECTED',
  ) => {
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await patchData<BankAccount>(
        `/admin/organizers/${organizerId}/bank-accounts/${account.id}`,
        { status: nextStatus },
      )
      setNotice(
        `Rekening ${account.bankName} ${nextStatus === 'VERIFIED' ? 'diverifikasi' : 'ditolak'}.`,
      )
      refresh()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={eoPageClass}>
      <OrganizerPageHeader
        title="Organizer"
        description="Tinjau organizer baru dan verifikasi rekening sebelum pencairan dapat diproses."
      />

      {notice && (
        <p className={eoAlertSuccessClass} role="status">
          {notice}
        </p>
      )}
      {!selectedId && actionError && (
        <p className={eoAlertErrorClass} role="alert">
          {actionError}
        </p>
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
              placeholder="Cari nama, slug, atau email"
              aria-label="Cari organizer"
              className={searchInputClass}
            />
          </div>
          <div className={toolbarRightClass}>
            <WorkspaceSelect
              value={status}
              options={statusOptions}
              onChange={changeStatus}
              ariaLabel="Filter status organizer"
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
            Memuat ulang daftar organizer...
          </p>
        )}

        {initialLoading && <OrganizerPanelLoading message="Memuat daftar organizer..." />}

        {!initialLoading && !listQuery.error && organizers.length === 0 && (
          <OrganizerEmptyState
            title="Tidak ada organizer"
            description="Belum ada organizer yang cocok dengan filter ini."
          />
        )}

        {!initialLoading && !listQuery.error && organizers.length > 0 && (
          <>
            <div className={eoTableWrapClass}>
              <table className={eoTableClass}>
                <thead>
                  <tr>
                    <th>Organizer</th>
                    <th>Kontak</th>
                    <th>Status</th>
                    <th>Event</th>
                    <th>Anggota</th>
                    <th>Dibuat</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {organizers.map((organizer) => (
                    <tr key={organizer.id}>
                      <td>
                        <strong className={eoCellStrongClass}>{organizer.name}</strong>
                        <small className={eoCellSubClass}>{organizer.slug}</small>
                      </td>
                      <td>
                        {organizer.contactEmail ?? '-'}
                        {organizer.contactPhone && (
                          <small className={eoCellSubClass}>{organizer.contactPhone}</small>
                        )}
                      </td>
                      <td>
                        <StatusPill status={organizer.status} />
                      </td>
                      <td>{organizer._count.events}</td>
                      <td>{organizer._count.members ?? 0}</td>
                      <td>{formatDate(organizer.createdAt)}</td>
                      <td>
                        <button
                          type="button"
                          className={eoTextLinkClass}
                          aria-pressed={selectedId === organizer.id}
                          onClick={() => openOrganizer(organizer)}
                        >
                          {selectedId === organizer.id ? (
                            'Sedang dibuka'
                          ) : (
                            <>
                              <span>Lihat detail</span>
                              <ArrowRightIcon />
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={eoCardListClass}>
              {organizers.map((organizer) => (
                <article key={organizer.id} className={eoCardClass}>
                  <div className="flex items-start justify-between gap-3">
                    <div className={eoCardTitleClass}>
                      <strong>{organizer.name}</strong>
                      <span>{organizer.slug}</span>
                      <span>{organizer.contactEmail ?? '-'}</span>
                      {organizer.contactPhone && <span>{organizer.contactPhone}</span>}
                    </div>
                    <StatusPill status={organizer.status} />
                  </div>
                  <div className={eoCardMetaClass}>
                    <span>{organizer._count.events} event</span>
                    <span>·</span>
                    <span>{organizer._count.members ?? 0} anggota</span>
                  </div>
                  <div className={eoCardFootClass}>
                    <span>Dibuat {formatDate(organizer.createdAt)}</span>
                  </div>
                  <button
                    type="button"
                    className={`${eoButtonSecondary} w-full`}
                    aria-pressed={selectedId === organizer.id}
                    onClick={() => openOrganizer(organizer)}
                  >
                    {selectedId === organizer.id ? (
                      'Sedang dibuka'
                    ) : (
                      <>
                        <span>Lihat detail</span>
                        <ArrowRightIcon />
                      </>
                    )}
                  </button>
                </article>
              ))}
            </div>

            {pagination && (
              <div className={paginationClass}>
                <span>
                  Menampilkan {(pagination.page - 1) * PAGE_SIZE + 1}-
                  {Math.min(pagination.page * PAGE_SIZE, pagination.total)} dari{' '}
                  {pagination.total.toLocaleString('id-ID')} organizer
                </span>
                <WorkspacePagination
                  page={pagination.page}
                  totalPages={pagination.totalPages}
                  ariaLabel="Navigasi halaman organizer"
                  onPage={changePage}
                />
              </div>
            )}
          </>
        )}
      </section>

      {selectedId && (
        <section ref={detailPanelRef} className={eoPanelClass}>
          <div className={eoPanelHeadClass}>
            <div>
              <h2 className={eoPanelTitleClass}>
                {detailMatches && detail
                  ? detail.name
                  : selectedSummary?.name ?? 'Detail organizer'}
              </h2>
              <p className={eoPanelDescClass}>
                {(detailMatches && detail ? detail.slug : selectedSummary?.slug) ?? ''}
              </p>
            </div>
            <div className={detailHeadActionsClass}>
              {(detailMatches && detail
                ? detail.status
                : selectedSummary?.status) && (
                <StatusPill
                  status={
                    detailMatches && detail
                      ? detail.status
                      : selectedSummary?.status ?? 'PENDING'
                  }
                />
              )}
              <button type="button" className={eoButtonSecondary} onClick={closeDetail}>
                Tutup
              </button>
            </div>
          </div>

          {actionError && (
            <div className="px-5 pt-5 [@media(max-width:760px)]:px-4">
              <p className={eoAlertErrorClass} role="alert">
                {actionError}
              </p>
            </div>
          )}

          {detailQuery.loading && <OrganizerPanelLoading message="Memuat detail organizer..." />}

          {!detailQuery.loading && detailQuery.error && (
            <div className={errorWrapClass}>
              <OrganizerErrorState message={detailQuery.error} onRetry={detailQuery.reload} />
            </div>
          )}

          {!detailQuery.loading && !detailQuery.error && detailMatches && detail && (
            <div className={eoPanelBodyClass}>
              <OrganizerDetailGrid>
                <OrganizerDetailItem label="Email kontak">
                  {detail.contactEmail ?? '-'}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Telepon kontak">
                  {detail.contactPhone ?? '-'}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Diverifikasi">
                  {detail.verifiedAt ? formatDate(detail.verifiedAt) : 'Belum'}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Jumlah event">
                  {detail._count.events}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Jumlah order">
                  {detail._count.orders ?? 0}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Diverifikasi oleh">
                  {detail.verifiedBy?.name ?? '-'}
                </OrganizerDetailItem>
              </OrganizerDetailGrid>

              {detail.description && <p className={eoHintClass}>{detail.description}</p>}

              {hasPermission(user, 'organizer.verify') && (
                <div className={detailSectionClass}>
                  <div>
                    <h3 className={detailSectionTitleClass}>Status organizer</h3>
                    <p className={detailSectionDescClass}>
                      Verifikasi organizer atau tangguhkan akun bila diperlukan.
                    </p>
                  </div>
                  <div className={eoFormActionsClass}>
                    {detail.status !== 'VERIFIED' && (
                      <button
                        type="button"
                        className={eoButtonPrimary}
                        disabled={saving}
                        onClick={() => void setOrganizerStatus(detail.id, 'VERIFIED')}
                      >
                        Verifikasi organizer
                      </button>
                    )}
                    {detail.status !== 'SUSPENDED' && (
                      <button
                        type="button"
                        className={eoButtonDanger}
                        disabled={saving}
                        onClick={() => void setOrganizerStatus(detail.id, 'SUSPENDED')}
                      >
                        Tangguhkan
                      </button>
                    )}
                    {detail.status === 'SUSPENDED' && (
                      <button
                        type="button"
                        className={eoButtonSecondary}
                        disabled={saving}
                        onClick={() => void setOrganizerStatus(detail.id, 'PENDING')}
                      >
                        Kembalikan ke pending
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className={detailSectionClass}>
                <div>
                  <h3 className={detailSectionTitleClass}>Rekening bank</h3>
                  <p className={detailSectionDescClass}>
                    Verifikasi rekening sebelum pencairan dapat diproses.
                  </p>
                </div>
                {(detail.bankAccounts ?? []).length === 0 ? (
                  <p className={eoHintClass}>Organizer belum menambahkan rekening.</p>
                ) : (
                  <>
                    <div className={detailTableWrapClass}>
                      <table className={eoTableClass}>
                        <thead>
                          <tr>
                            <th>Bank</th>
                            <th>Nomor</th>
                            <th>Pemilik</th>
                            <th>Status</th>
                            <th>Utama</th>
                            <th>Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(detail.bankAccounts ?? []).map((account) => (
                            <tr key={account.id}>
                              <td>
                                <strong className={eoCellStrongClass}>{account.bankName}</strong>
                                <small className={eoCellSubClass}>{account.bankCode}</small>
                              </td>
                              <td>{account.accountNumber}</td>
                              <td>{account.accountHolderName}</td>
                              <td>
                                <StatusPill status={account.status} />
                              </td>
                              <td>{account.isPrimary ? 'Ya' : '-'}</td>
                              <td>
                                {hasPermission(user, 'bank_account.verify') &&
                                account.status === 'PENDING' ? (
                                  <div className="flex flex-wrap items-center gap-1">
                                    <button
                                      type="button"
                                      className={detailActionTextClass}
                                      disabled={saving}
                                      onClick={() =>
                                        void reviewBankAccount(detail.id, account, 'VERIFIED')
                                      }
                                    >
                                      Verifikasi
                                    </button>
                                    <button
                                      type="button"
                                      className={eoDangerTextButtonClass}
                                      disabled={saving}
                                      onClick={() =>
                                        void reviewBankAccount(detail.id, account, 'REJECTED')
                                      }
                                    >
                                      Tolak
                                    </button>
                                  </div>
                                ) : (
                                  '-'
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className={detailCardListClass}>
                      {(detail.bankAccounts ?? []).map((account) => (
                        <article key={account.id} className={eoCardClass}>
                          <div className="flex items-start justify-between gap-3">
                            <div className={eoCardTitleClass}>
                              <strong>{account.bankName}</strong>
                              <span>
                                {account.bankCode} · {account.accountNumber}
                              </span>
                              <span>{account.accountHolderName}</span>
                            </div>
                            <StatusPill status={account.status} />
                          </div>
                          <div className={eoCardMetaClass}>
                            <span>{account.isPrimary ? 'Rekening utama' : 'Rekening cadangan'}</span>
                          </div>
                          {hasPermission(user, 'bank_account.verify') &&
                            account.status === 'PENDING' && (
                              <div className="flex flex-wrap items-center gap-1 border-t border-line-light pt-2">
                                <button
                                  type="button"
                                  className={detailActionTextClass}
                                  disabled={saving}
                                  onClick={() =>
                                    void reviewBankAccount(detail.id, account, 'VERIFIED')
                                  }
                                >
                                  Verifikasi
                                </button>
                                <button
                                  type="button"
                                  className={eoDangerTextButtonClass}
                                  disabled={saving}
                                  onClick={() =>
                                    void reviewBankAccount(detail.id, account, 'REJECTED')
                                  }
                                >
                                  Tolak
                                </button>
                              </div>
                            )}
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div className={detailSectionClass}>
                <div>
                  <h3 className={detailSectionTitleClass}>Anggota</h3>
                  <p className={detailSectionDescClass}>Tim yang terdaftar pada organizer ini.</p>
                </div>
                {(detail.members ?? []).length === 0 ? (
                  <p className={eoHintClass}>Belum ada anggota.</p>
                ) : (
                  <>
                    <div className={detailTableWrapClass}>
                      <table className={eoTableClass}>
                        <thead>
                          <tr>
                            <th>Nama</th>
                            <th>Email</th>
                            <th>Peran</th>
                            <th>Status akun</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(detail.members ?? []).map((member) => (
                            <tr key={member.userId}>
                              <td>
                                <strong className={eoCellStrongClass}>{member.user.name}</strong>
                              </td>
                              <td>{member.user.email}</td>
                              <td>{member.memberRole}</td>
                              <td>
                                <StatusPill status={member.user.status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className={detailCardListClass}>
                      {(detail.members ?? []).map((member) => (
                        <article key={member.userId} className={eoCardClass}>
                          <div className="flex items-start justify-between gap-3">
                            <div className={eoCardTitleClass}>
                              <strong>{member.user.name}</strong>
                              <span>{member.user.email}</span>
                            </div>
                            <StatusPill status={member.user.status} />
                          </div>
                          <div className={eoCardMetaClass}>
                            <span>{member.memberRole}</span>
                          </div>
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
