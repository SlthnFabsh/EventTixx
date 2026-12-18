import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../../api/client'
import { ArrowRightIcon, SearchIcon } from '../../../components/icons'
import { WorkspacePagination } from '../../../components/workspace-pagination'
import { WorkspaceSelect, type WorkspaceSelectOption } from '../../../components/workspace-select'
import { StatusPill } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate, patchData, statusLabel } from '../../../features/workspace/workspace-api'
import {
  OrganizerDetailGrid,
  OrganizerDetailItem,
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
import {
  financeDetailHeadActionsClass,
  financeDetailSectionClass,
  financeDetailSectionTitleClass,
  financeErrorWrapClass,
  financePageActionClass,
  financePaginationClass,
  financeScrollToPanel,
  financeSearchClass,
  financeSearchIconClass,
  financeSearchInputClass,
  financeToolbarClass,
  financeToolbarRightClass,
} from './finance-ui'

type ActivationPricing = {
  gateActivationFee: number
  freeGateAccounts: number
  additionalGateFee: number
}

type ActivationPayment = {
  id: string
  invoiceNumber: string
  providerOrderId: string
  kind: string
  status: string
  grossAmount: number
  previousPaidAmount: number
  ticketFee: number
  gateActivationFee: number
  additionalGateFee: number
  ticketQuota: number
  categoryCount: number
  gateAccountCount: number
  pricingSnapshot: Record<string, unknown>
  detailsSnapshot: Record<string, unknown>
  transactionId: string | null
  paymentType: string | null
  paidAt: string | null
  createdAt: string
  event: { id: string; title: string }
  organizer: { id: string; name: string }
}

type ActivationPaymentList = {
  items: ActivationPayment[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
}

const PAGE_SIZE = 10
const paymentStatuses = ['PENDING', 'PAID', 'FAILED', 'EXPIRED', 'CANCELLED']
const statusOptions: WorkspaceSelectOption[] = [
  { value: '', label: 'Semua status' },
  ...paymentStatuses.map((value) => ({ value, label: statusLabel(value) })),
]

const costListClass = 'm-0 grid overflow-hidden rounded-[8px] border border-line-light'
const costRowClass =
  'flex justify-between gap-4 border-b border-line-light px-4 py-3 last:border-b-0 [@media(max-width:760px)]:items-start'
const costTermClass = 'text-xs text-subtle'
const costValueClass = 'm-0 text-right text-xs font-semibold text-brand-navy'
const totalRowClass =
  'flex justify-between gap-4 bg-[#f8fafc] px-4 py-3 text-[15px] font-bold text-brand-navy [@media(max-width:760px)]:items-start'
const totalValueClass = 'm-0 text-right font-semibold text-brand-deep'
const snapshotClass = 'rounded-[8px] border border-line-light bg-[#f8fafc] px-4 py-3'
const snapshotSummaryClass =
  'cursor-pointer text-xs font-semibold text-brand-navy focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'
const snapshotPreClass =
  'mt-3 mb-0 max-h-[360px] overflow-auto whitespace-pre-wrap rounded-[6px] border border-line-light bg-white p-3 [font:12px/1.5_ui-monospace,SFMono-Regular,Consolas,monospace] [overflow-wrap:anywhere]'

type PricingForm = {
  gateActivationFee: string
  freeGateAccounts: string
  additionalGateFee: string
}

const formFromPricing = (pricing: ActivationPricing): PricingForm => ({
  gateActivationFee: String(pricing.gateActivationFee),
  freeGateAccounts: String(pricing.freeGateAccounts),
  additionalGateFee: String(pricing.additionalGateFee),
})

export function SuperAdminEventActivationPage() {
  const { user } = useAuth()
  const pricingQuery = useApiQuery<ActivationPricing>('/admin/event-activation/pricing')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selectedPayment, setSelectedPayment] = useState<ActivationPayment | null>(null)
  const [pricingDraft, setPricingDraft] = useState<PricingForm | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const detailPanelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!selectedPayment) return
    financeScrollToPanel(detailPanelRef.current)
  }, [selectedPayment])

  useEffect(() => {
    const nextQuery = search.trim()
    if (nextQuery === query) return
    const timer = window.setTimeout(() => {
      setQuery(nextQuery)
      setPage(1)
      setSelectedPayment(null)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [search, query])

  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
  if (status) params.set('status', status)
  if (query) params.set('q', query)
  const listQuery = useApiQuery<ActivationPaymentList>(
    `/admin/event-activation/payments?${params.toString()}`,
  )

  if (!hasPermission(user, 'report.view_all')) {
    return <Navigate to="/workspace" replace />
  }

  const pricing = pricingQuery.data
  const pricingForm = pricing ? pricingDraft ?? formFromPricing(pricing) : null
  const list = listQuery.data
  const payments = list?.items ?? []
  const pagination = list?.pagination
  const initialLoading = listQuery.loading && !list
  const hasFilters = Boolean(status || query || search)

  const closeDetail = () => setSelectedPayment(null)

  const changePricing = (patch: Partial<PricingForm>) => {
    if (!pricing) return
    setPricingDraft((current) => ({ ...(current ?? formFromPricing(pricing)), ...patch }))
  }

  const openPayment = (payment: ActivationPayment) => {
    const alreadyOpen = selectedPayment?.id === payment.id
    setSelectedPayment(payment)
    if (alreadyOpen) {
      window.requestAnimationFrame(() => financeScrollToPanel(detailPanelRef.current))
    }
  }

  const changeStatus = (nextStatus: string) => {
    setStatus(nextStatus)
    setPage(1)
    setSelectedPayment(null)
  }

  const resetFilters = () => {
    setStatus('')
    setSearch('')
    setQuery('')
    setPage(1)
    setSelectedPayment(null)
  }

  const changePage = (nextPage: number) => {
    setPage(nextPage)
    setSelectedPayment(null)
  }

  const savePricing = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!pricingForm) return
    if (
      pricingForm.gateActivationFee.trim() === '' ||
      pricingForm.freeGateAccounts.trim() === '' ||
      pricingForm.additionalGateFee.trim() === ''
    ) {
      setError('Semua harga harus berupa bilangan bulat nol atau lebih.')
      return
    }
    const gateActivationFee = Number(pricingForm.gateActivationFee)
    const freeGateAccounts = Number(pricingForm.freeGateAccounts)
    const additionalGateFee = Number(pricingForm.additionalGateFee)
    const amounts = [gateActivationFee, additionalGateFee]
    if (!amounts.every((amount) => Number.isSafeInteger(amount) && amount >= 0)) {
      setError('Semua harga harus berupa bilangan bulat nol atau lebih.')
      return
    }
    if (!Number.isInteger(freeGateAccounts) || freeGateAccounts < 0 || freeGateAccounts > 1000) {
      setError('Kuota gratis akun Gate harus berupa angka bulat antara 0 sampai 1.000.')
      return
    }
    setSaving(true)
    try {
      await patchData<ActivationPricing>('/admin/event-activation/pricing', {
        gateActivationFee,
        freeGateAccounts,
        additionalGateFee,
      })
      setPricingDraft(null)
      setNotice('Tarif aktivasi diperbarui. Invoice yang sudah dibuat tetap menggunakan snapshot harga sebelumnya.')
      pricingQuery.reload()
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={eoPageClass}>
      <OrganizerPageHeader
        title="Aktivasi event"
        description="Atur biaya aktivasi Gate dan akun Gate tambahan. Jumlah tiket tidak memengaruhi biaya."
        action={
          <Link to="/workspace/events" className={financePageActionClass}>
            Kelola event
            <ArrowRightIcon />
          </Link>
        }
      />

      <section className={eoPanelClass}>
        <div className={eoPanelHeadClass}>
          <div>
            <h2 className={eoPanelTitleClass}>Pengaturan tarif aktivasi</h2>
            <p className={eoPanelDescClass}>
              Tarif hanya berlaku untuk aktivasi Gate System dan akun Gate tambahan. Kuota tiket tidak dikenakan biaya.
            </p>
          </div>
        </div>

        {pricingQuery.loading && !pricing && (
          <OrganizerPanelLoading message="Memuat tarif aktivasi..." />
        )}

        {!pricingQuery.loading && pricingQuery.error && (
          <div className={financeErrorWrapClass}>
            <OrganizerErrorState message={pricingQuery.error} onRetry={pricingQuery.reload} />
          </div>
        )}

        {!pricingQuery.loading && !pricingQuery.error && !pricing && (
          <OrganizerEmptyState
            title="Tarif aktivasi belum tersedia"
            description="Pengaturan tarif aktivasi Gate belum dapat dimuat."
          />
        )}

        {pricing && pricingForm && (
          <form className={eoPanelBodyClass} onSubmit={(event) => void savePricing(event)}>
            <div className={eoFormGridClass}>
              <label className={eoFormLabelClass}>
                Aktivasi Gate System (Rp)
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={pricingForm.gateActivationFee}
                  onChange={(event) =>
                    changePricing({ gateActivationFee: event.target.value })
                  }
                  required
                  className={eoFormInputClass}
                />
              </label>
              <label className={eoFormLabelClass}>
                Akun Gate gratis
                <input
                  type="number"
                  min={0}
                  max={1000}
                  step={1}
                  value={pricingForm.freeGateAccounts}
                  onChange={(event) => changePricing({ freeGateAccounts: event.target.value })}
                  required
                  className={eoFormInputClass}
                />
              </label>
              <label className={eoFormLabelClass}>
                Biaya tiap akun tambahan (Rp)
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={pricingForm.additionalGateFee}
                  onChange={(event) =>
                    changePricing({ additionalGateFee: event.target.value })
                  }
                  required
                  className={eoFormInputClass}
                />
              </label>
            </div>

            {error && (
              <p className={eoAlertErrorClass} role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className={eoAlertSuccessClass} role="status">
                {notice}
              </p>
            )}

            <div className={eoFormActionsClass}>
              <button type="submit" className={eoButtonPrimary} disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan tarif'}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className={eoPanelClass}>
        <div className={eoPanelHeadClass}>
          <div>
            <h2 className={eoPanelTitleClass}>Riwayat invoice aktivasi</h2>
            <p className={eoPanelDescClass}>
              {list
                ? `${list.pagination.total.toLocaleString('id-ID')} invoice sesuai filter.`
                : 'Transaksi aktivasi terpisah dari pembelian tiket.'}
            </p>
          </div>
        </div>

        <div className={financeToolbarClass}>
          <div className={financeSearchClass}>
            <SearchIcon className={financeSearchIconClass} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari invoice, event, atau organizer"
              aria-label="Cari invoice aktivasi"
              className={financeSearchInputClass}
            />
          </div>
          <div className={financeToolbarRightClass}>
            <WorkspaceSelect
              value={status}
              options={statusOptions}
              onChange={changeStatus}
              ariaLabel="Filter status invoice aktivasi"
            />
            {hasFilters && (
              <button type="button" className={eoButtonSecondary} onClick={resetFilters}>
                Reset
              </button>
            )}
          </div>
        </div>

        {!listQuery.loading && listQuery.error && (
          <div className={financeErrorWrapClass}>
            <OrganizerErrorState message={listQuery.error} onRetry={listQuery.reload} />
          </div>
        )}

        {initialLoading && <OrganizerPanelLoading message="Memuat invoice aktivasi..." />}

        {!initialLoading && !listQuery.error && payments.length === 0 && (
          <OrganizerEmptyState
            title="Tidak ada invoice aktivasi"
            description="Belum ada invoice aktivasi yang sesuai filter."
          />
        )}

        {!initialLoading && !listQuery.error && payments.length > 0 && (
          <>
            <div className={eoTableWrapClass}>
              <table className={eoTableClass}>
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Event Organizer</th>
                    <th>Event</th>
                    <th>Kuota / Gate</th>
                    <th>Nominal</th>
                    <th>Status</th>
                    <th>Tanggal</th>
                    <th>Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id}>
                      <td>
                        <strong className={eoCellStrongClass}>
                          <code>{payment.invoiceNumber}</code>
                        </strong>
                        <small className={eoCellSubClass}>
                          {payment.kind === 'INITIAL' ? 'Aktivasi awal' : 'Tagihan tambahan'}
                        </small>
                      </td>
                      <td>{payment.organizer.name}</td>
                      <td>{payment.event.title}</td>
                      <td>
                        {payment.ticketQuota.toLocaleString('id-ID')} tiket
                        <small className={eoCellSubClass}>{payment.gateAccountCount} akun Gate</small>
                      </td>
                      <td>{formatCurrency(payment.grossAmount)}</td>
                      <td>
                        <StatusPill status={payment.status} />
                      </td>
                      <td>{formatDate(payment.createdAt)}</td>
                      <td>
                        <button
                          type="button"
                          className={eoTextLinkClass}
                          aria-pressed={selectedPayment?.id === payment.id}
                          onClick={() => openPayment(payment)}
                        >
                          {selectedPayment?.id === payment.id ? (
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
              {payments.map((payment) => (
                <article key={payment.id} className={eoCardClass}>
                  <div className="flex items-start justify-between gap-3">
                    <div className={eoCardTitleClass}>
                      <strong>{payment.invoiceNumber}</strong>
                      <span>{payment.organizer.name}</span>
                      <span>{payment.event.title}</span>
                    </div>
                    <StatusPill status={payment.status} />
                  </div>
                  <div className={eoCardMetaClass}>
                    <span>{payment.kind === 'INITIAL' ? 'Aktivasi awal' : 'Tagihan tambahan'}</span>
                    <span>·</span>
                    <span>{payment.ticketQuota.toLocaleString('id-ID')} tiket</span>
                    <span>·</span>
                    <span>{payment.gateAccountCount} akun Gate</span>
                  </div>
                  <div className={eoCardFootClass}>
                    <span>{formatDate(payment.createdAt)}</span>
                    <strong className="text-xs font-semibold text-brand-navy">
                      {formatCurrency(payment.grossAmount)}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className={`${eoButtonSecondary} w-full`}
                    aria-pressed={selectedPayment?.id === payment.id}
                    onClick={() => openPayment(payment)}
                  >
                    {selectedPayment?.id === payment.id ? (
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
              <div className={financePaginationClass}>
                <span>
                  Menampilkan {(pagination.page - 1) * PAGE_SIZE + 1}-
                  {Math.min(pagination.page * PAGE_SIZE, pagination.total)} dari{' '}
                  {pagination.total.toLocaleString('id-ID')} invoice
                </span>
                <WorkspacePagination
                  page={pagination.page}
                  totalPages={pagination.totalPages}
                  ariaLabel="Navigasi halaman invoice aktivasi"
                  onPage={changePage}
                />
              </div>
            )}
          </>
        )}
      </section>

      {selectedPayment && (
        <section ref={detailPanelRef} className={eoPanelClass}>
          <div className={eoPanelHeadClass}>
            <div>
              <h2 className={eoPanelTitleClass}>{selectedPayment.invoiceNumber}</h2>
              <p className={eoPanelDescClass}>
                {selectedPayment.organizer.name} - {selectedPayment.event.title}
              </p>
            </div>
            <div className={financeDetailHeadActionsClass}>
              <StatusPill status={selectedPayment.status} />
              <button type="button" className={eoButtonSecondary} onClick={closeDetail}>
                Tutup
              </button>
            </div>
          </div>

          <div className={eoPanelBodyClass}>
            <section className="grid gap-3">
              <h3 className={financeDetailSectionTitleClass}>Rincian biaya</h3>
              <dl className={costListClass}>
                <div className={costRowClass}>
                  <dt className={costTermClass}>
                    {selectedPayment.pricingSnapshot.model === 'GATE_ONLY'
                      ? 'Kuota tiket (bebas biaya)'
                      : 'Kuota tiket invoice'}
                  </dt>
                  <dd className={costValueClass}>
                    {selectedPayment.ticketQuota.toLocaleString('id-ID')}
                  </dd>
                </div>
                <div className={costRowClass}>
                  <dt className={costTermClass}>Kategori tiket</dt>
                  <dd className={costValueClass}>{selectedPayment.categoryCount}</dd>
                </div>
                <div className={costRowClass}>
                  <dt className={costTermClass}>Akun Gate</dt>
                  <dd className={costValueClass}>{selectedPayment.gateAccountCount}</dd>
                </div>
                {selectedPayment.ticketFee > 0 && (
                  <div className={costRowClass}>
                    <dt className={costTermClass}>Biaya penerbitan tiket</dt>
                    <dd className={costValueClass}>{formatCurrency(selectedPayment.ticketFee)}</dd>
                  </div>
                )}
                <div className={costRowClass}>
                  <dt className={costTermClass}>Aktivasi Gate System</dt>
                  <dd className={costValueClass}>
                    {formatCurrency(selectedPayment.gateActivationFee)}
                  </dd>
                </div>
                <div className={costRowClass}>
                  <dt className={costTermClass}>Tambahan akun Gate</dt>
                  <dd className={costValueClass}>
                    {formatCurrency(selectedPayment.additionalGateFee)}
                  </dd>
                </div>
                {selectedPayment.previousPaidAmount > 0 && (
                  <div className={costRowClass}>
                    <dt className={costTermClass}>
                      {selectedPayment.pricingSnapshot.model === 'GATE_ONLY'
                        ? 'Biaya Gate sebelumnya'
                        : 'Biaya aktivasi sebelumnya'}
                    </dt>
                    <dd className={costValueClass}>
                      {formatCurrency(selectedPayment.previousPaidAmount)}
                    </dd>
                  </div>
                )}
                <div className={totalRowClass}>
                  <dt>
                    {selectedPayment.previousPaidAmount > 0 ? 'Tagihan tambahan' : 'Nominal invoice'}
                  </dt>
                  <dd className={totalValueClass}>
                    {formatCurrency(selectedPayment.grossAmount)}
                  </dd>
                </div>
              </dl>
            </section>

            <section className={financeDetailSectionClass}>
              <h3 className={financeDetailSectionTitleClass}>Informasi invoice</h3>
              <OrganizerDetailGrid>
                <OrganizerDetailItem label="Jenis invoice">
                  {selectedPayment.kind === 'INITIAL' ? 'Aktivasi awal' : 'Tagihan tambahan'}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Order penyedia">
                  {selectedPayment.providerOrderId}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Status pembayaran">
                  {statusLabel(selectedPayment.status)}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Tanggal transaksi">
                  {formatDate(selectedPayment.createdAt)}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Dibayar">
                  {selectedPayment.paidAt ? formatDate(selectedPayment.paidAt) : 'Belum'}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="ID transaksi gateway">
                  {selectedPayment.transactionId ?? '-'}
                </OrganizerDetailItem>
                <OrganizerDetailItem label="Metode pembayaran">
                  {selectedPayment.paymentType ?? '-'}
                </OrganizerDetailItem>
              </OrganizerDetailGrid>
            </section>

            <section className={financeDetailSectionClass}>
              <h3 className={financeDetailSectionTitleClass}>Snapshot invoice</h3>
              <details className={snapshotClass}>
                <summary className={snapshotSummaryClass}>
                  Snapshot harga dan rincian transaksi
                </summary>
                <pre className={snapshotPreClass}>
                  {JSON.stringify(
                    {
                      pricing: selectedPayment.pricingSnapshot,
                      details: selectedPayment.detailsSnapshot,
                    },
                    null,
                    2,
                  )}
                </pre>
              </details>
            </section>
          </div>
        </section>
      )}
    </div>
  )
}
