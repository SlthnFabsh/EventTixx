import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../../api/client'
import { DataState, StatusPill, WorkspaceHeading, WorkspacePage } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate, patchData, statusLabel } from '../../../features/workspace/workspace-api'
import {
  SaCard,
  SaCardHead,
  SaField,
  SaFilters,
  SaPagination,
  saButtonOutline,
  saButtonPrimary,
  saButtonQuiet,
  saCellStrongClass,
  saFieldGrowClass,
  saFilterActionsClass,
  saFormActionsClass,
  saTableClass,
  saTableLinkClass,
  saTableWrapClass,
} from './shared'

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

const paymentStatuses = ['PENDING', 'PAID', 'FAILED', 'EXPIRED', 'CANCELLED']

const formGridClass =
  'grid grid-cols-3 gap-[14px] px-5 pb-5 pt-[18px] [@media(max-width:680px)]:grid-cols-1'
const formMessageClass = 'col-span-full'
const alertErrorClass =
  'm-0 col-span-full rounded-[6px] border border-[#f1caca] bg-[#fff3f3] px-[14px] py-3 text-xs text-[#9c3438]'
const alertSuccessClass =
  'm-0 col-span-full rounded-[6px] border border-[#cce8d8] bg-[#effaf4] px-[14px] py-3 text-xs text-[#236942]'
const detailHeadClass =
  'flex items-start justify-between gap-4 border-b border-line-light px-5 py-[18px] [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-stretch'
const detailHeadActionsClass =
  'flex flex-none items-center gap-2 [@media(max-width:680px)]:w-full [@media(max-width:680px)]:[&>*]:w-full'
const costsClass = 'm-0 grid gap-0 border-t border-line-light'
const costRowClass =
  'flex justify-between gap-4 border-b border-line-light py-3 [@media(max-width:760px)]:items-start'
const costTermClass = 'text-subtle'
const costValueClass = 'm-0 text-right font-semibold text-brand-navy'
const totalRowClass =
  'flex justify-between gap-4 border-b-0 border-line-light pb-3 pt-4 text-[17px] font-bold text-brand-navy [@media(max-width:760px)]:items-start'
const totalValueClass = 'm-0 text-right font-semibold text-brand-deep'
const snapshotClass = 'border-t border-line-light px-5 py-4'
const snapshotSummaryClass = 'cursor-pointer font-semibold text-brand-navy'
const snapshotPreClass =
  'mt-[14px] max-h-[360px] overflow-auto whitespace-pre-wrap rounded-[6px] bg-[#f6f8fb] p-3 [font:12px/1.5_ui-monospace,SFMono-Regular,Consolas,monospace] [overflow-wrap:anywhere]'

export function SuperAdminEventActivationPage() {
  const { user } = useAuth()
  const pricingQuery = useApiQuery<ActivationPricing>('/admin/event-activation/pricing')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [applied, setApplied] = useState({ status: '', q: '' })
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<ActivationPayment | null>(null)
  const [pricingDraft, setPricingDraft] = useState<ActivationPricing | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const params = new URLSearchParams({ page: String(page), limit: '10' })
  if (applied.status) params.set('status', applied.status)
  if (applied.q) params.set('q', applied.q)
  const listQuery = useApiQuery<ActivationPaymentList>(`/admin/event-activation/payments?${params.toString()}`)

  if (!hasPermission(user, 'report.view_all')) {
    return <Navigate to="/workspace" replace />
  }

  const payments = listQuery.data?.items ?? []
  const pricing = pricingQuery.data

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setApplied({ status, q: search.trim() })
    setPage(1)
  }

  const savePricing = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setNotice('')
    const currentPricing = pricingDraft ?? pricing
    if (!currentPricing) return
    const gateActivationFee = Number(currentPricing.gateActivationFee)
    const freeGateAccounts = Number(currentPricing.freeGateAccounts)
    const additionalGateFee = Number(currentPricing.additionalGateFee)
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
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="PENGELOLAAN PEMBAYARAN"
        title="Aktivasi event"
        description="Atur biaya aktivasi Gate dan akun Gate tambahan. Jumlah tiket tidak memengaruhi biaya."
        aside={<Link to="/workspace/events" className={saButtonOutline}>Kelola event</Link>}
      />

      <SaCard>
        <SaCardHead
          title="Pengaturan tarif aktivasi"
          description="Tarif hanya berlaku untuk aktivasi Gate System dan akun Gate tambahan. Kuota tiket tidak dikenakan biaya."
        />
        <DataState loading={pricingQuery.loading} error={pricingQuery.error} empty={!pricing}>
          {pricing && (
            <form className={`${formGridClass} items-start`} onSubmit={(event) => void savePricing(event)}>
              <SaField label="Aktivasi Gate System (Rp)">
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={pricingDraft?.gateActivationFee ?? pricing.gateActivationFee}
                  onChange={(event) => setPricingDraft((current) => ({
                    ...(current ?? pricing),
                    gateActivationFee: Number(event.target.value),
                  }))}
                  required
                />
              </SaField>
              <SaField label="Akun Gate gratis">
                <input
                  type="number"
                  min={0}
                  max={1000}
                  step={1}
                  value={pricingDraft?.freeGateAccounts ?? pricing.freeGateAccounts}
                  onChange={(event) => setPricingDraft((current) => ({
                    ...(current ?? pricing),
                    freeGateAccounts: Number(event.target.value),
                  }))}
                  required
                />
              </SaField>
              <SaField label="Biaya tiap akun tambahan (Rp)">
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={pricingDraft?.additionalGateFee ?? pricing.additionalGateFee}
                  onChange={(event) => setPricingDraft((current) => ({
                    ...(current ?? pricing),
                    additionalGateFee: Number(event.target.value),
                  }))}
                  required
                />
              </SaField>
              {error && <div className={alertErrorClass} role="alert">{error}</div>}
              {notice && <div className={alertSuccessClass} role="status">{notice}</div>}
              <div className={`${saFormActionsClass} ${formMessageClass}`}>
                <button type="submit" className={saButtonPrimary} disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan tarif'}
                </button>
              </div>
            </form>
          )}
        </DataState>
      </SaCard>

      <SaCard>
        <SaCardHead
          title="Riwayat invoice aktivasi"
          description={listQuery.data ? `${listQuery.data.pagination.total.toLocaleString('id-ID')} invoice sesuai filter.` : 'Transaksi aktivasi terpisah dari pembelian tiket.'}
        />
        <SaFilters onSubmit={applyFilters} label="Filter invoice aktivasi">
          <SaField label="Status">
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">Semua status</option>
              {paymentStatuses.map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
            </select>
          </SaField>
          <SaField label="Cari invoice, event, atau organizer" className={saFieldGrowClass}>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nomor invoice, nama event, atau organizer" />
          </SaField>
          <div className={saFilterActionsClass}>
            <button type="submit" className={saButtonPrimary}>Terapkan</button>
            {(applied.status || applied.q) && (
              <button
                type="button"
                className={saButtonQuiet}
                onClick={() => {
                  setStatus('')
                  setSearch('')
                  setApplied({ status: '', q: '' })
                  setPage(1)
                }}
              >
                Reset
              </button>
            )}
          </div>
        </SaFilters>
        <DataState
          loading={listQuery.loading}
          error={listQuery.error}
          empty={payments.length === 0}
          emptyText="Belum ada invoice aktivasi yang sesuai filter."
        >
          <div className={saTableWrapClass}>
            <table className={saTableClass}>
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
                    <td data-label="Invoice">
                      <strong className={saCellStrongClass}><code>{payment.invoiceNumber}</code></strong>
                      <small>{payment.kind === 'INITIAL' ? 'Aktivasi awal' : 'Tagihan tambahan'}</small>
                    </td>
                    <td data-label="Event Organizer">{payment.organizer.name}</td>
                    <td data-label="Event">{payment.event.title}</td>
                    <td data-label="Kuota / Gate">
                      {payment.ticketQuota.toLocaleString('id-ID')} tiket
                      <small>{payment.gateAccountCount} akun Gate</small>
                    </td>
                    <td data-label="Nominal">{formatCurrency(payment.grossAmount)}</td>
                    <td data-label="Status"><StatusPill status={payment.status} /></td>
                    <td data-label="Tanggal">{formatDate(payment.createdAt)}</td>
                    <td data-label="Detail">
                      <button type="button" className={saTableLinkClass} onClick={() => setSelected(payment)}>Lihat detail</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataState>
        {listQuery.data && listQuery.data.pagination.total > 0 && (
          <SaPagination
            page={listQuery.data.pagination.page}
            totalPages={listQuery.data.pagination.totalPages}
            total={listQuery.data.pagination.total}
            onPage={setPage}
          />
        )}
      </SaCard>

      {selected && (
        <SaCard>
          <div className={detailHeadClass}>
            <div>
              <span>DETAIL INVOICE</span>
              <h2 className="mx-0 my-1 text-[17px] font-bold text-brand-navy">{selected.invoiceNumber}</h2>
              <p className="m-0 text-xs text-subtle">{selected.organizer.name} · {selected.event.title}</p>
            </div>
            <div className={detailHeadActionsClass}>
              <StatusPill status={selected.status} />
              <button type="button" className={saButtonQuiet} onClick={() => setSelected(null)}>Tutup</button>
            </div>
          </div>
          <dl className={costsClass}>
            <div className={costRowClass}>
              <dt className={costTermClass}>{selected.pricingSnapshot.model === 'GATE_ONLY' ? 'Kuota tiket (bebas biaya)' : 'Kuota tiket invoice'}</dt>
              <dd className={costValueClass}>{selected.ticketQuota.toLocaleString('id-ID')}</dd>
            </div>
            <div className={costRowClass}><dt className={costTermClass}>Kategori tiket</dt><dd className={costValueClass}>{selected.categoryCount}</dd></div>
            <div className={costRowClass}><dt className={costTermClass}>Akun Gate</dt><dd className={costValueClass}>{selected.gateAccountCount}</dd></div>
            {selected.ticketFee > 0 && (
              <div className={costRowClass}>
                <dt className={costTermClass}>Biaya penerbitan tiket</dt>
                <dd className={costValueClass}>{formatCurrency(selected.ticketFee)}</dd>
              </div>
            )}
            <div className={costRowClass}>
              <dt className={costTermClass}>Aktivasi Gate System</dt>
              <dd className={costValueClass}>{formatCurrency(selected.gateActivationFee)}</dd>
            </div>
            <div className={costRowClass}>
              <dt className={costTermClass}>Tambahan akun Gate</dt>
              <dd className={costValueClass}>{formatCurrency(selected.additionalGateFee)}</dd>
            </div>
            {selected.previousPaidAmount > 0 && (
              <div className={costRowClass}>
                <dt className={costTermClass}>{selected.pricingSnapshot.model === 'GATE_ONLY' ? 'Biaya Gate sebelumnya' : 'Biaya aktivasi sebelumnya'}</dt>
                <dd className={costValueClass}>{formatCurrency(selected.previousPaidAmount)}</dd>
              </div>
            )}
            <div className={totalRowClass}>
              <dt>{selected.previousPaidAmount > 0 ? 'Tagihan tambahan' : 'Nominal invoice'}</dt>
              <dd className={totalValueClass}>{formatCurrency(selected.grossAmount)}</dd>
            </div>
            <div className={costRowClass}><dt className={costTermClass}>Status pembayaran</dt><dd className={costValueClass}>{statusLabel(selected.status)}</dd></div>
            <div className={costRowClass}><dt className={costTermClass}>Tanggal transaksi</dt><dd className={costValueClass}>{formatDate(selected.createdAt)}</dd></div>
            <div className={costRowClass}><dt className={costTermClass}>ID transaksi gateway</dt><dd className={costValueClass}>{selected.transactionId ?? '-'}</dd></div>
            <div className={costRowClass}><dt className={costTermClass}>Metode pembayaran</dt><dd className={costValueClass}>{selected.paymentType ?? '-'}</dd></div>
          </dl>
          <details className={snapshotClass}>
            <summary className={snapshotSummaryClass}>Snapshot harga dan rincian transaksi</summary>
            <pre className={snapshotPreClass}>{JSON.stringify({ pricing: selected.pricingSnapshot, details: selected.detailsSnapshot }, null, 2)}</pre>
          </details>
        </SaCard>
      )}
    </WorkspacePage>
  )
}
