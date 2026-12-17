import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../../api/client'
import { DataState, StatusPill, WorkspaceHeading, WorkspacePage } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate, patchData, statusLabel } from '../../../features/workspace/workspace-api'
import { SaCard, SaCardHead, SaField, SaFilters, SaPagination } from './shared'

type PricingPackage = {
  id: string
  name: string
  minQuota: number
  maxQuota: number
  price: number
}

type ActivationPricing = {
  gateActivationFee: number
  freeGateAccounts: number
  additionalGateFee: number
  ticketPackages: PricingPackage[]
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
    const ticketPackages = currentPricing.ticketPackages.map((item) => ({
      id: item.id,
      price: Number(item.price),
    }))
    const amounts = [gateActivationFee, additionalGateFee, ...ticketPackages.map((item) => item.price)]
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
        ticketPackages,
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
        description="Atur tarif aktivasi berikutnya dan pantau invoice Event Organizer. Nilai invoice memakai snapshot saat dibuat."
        aside={<Link to="/workspace/events" className="sa-btn sa-btn-outline">Kelola event</Link>}
      />

      <SaCard>
        <SaCardHead
          title="Pengaturan tarif aktivasi"
          description="Perubahan berlaku untuk invoice baru. Batas kuota setiap paket tidak dapat diubah dari halaman ini."
        />
        <DataState loading={pricingQuery.loading} error={pricingQuery.error} empty={!pricing}>
          {pricing && (
            <form className="sa-form-grid event-activation-pricing-form" onSubmit={(event) => void savePricing(event)}>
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
              <div className="event-activation-package-list">
                {pricing.ticketPackages.map((item) => (
                  <SaField key={item.id} label={`${item.name} (${item.minQuota.toLocaleString('id-ID')}-${item.maxQuota.toLocaleString('id-ID')} tiket) · ${formatCurrency(item.price)}`}>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={pricingDraft?.ticketPackages.find((entry) => entry.id === item.id)?.price ?? item.price}
                      onChange={(event) => setPricingDraft((current) => {
                        const base = current ?? pricing
                        return {
                          ...base,
                          ticketPackages: base.ticketPackages.map((entry) =>
                            entry.id === item.id ? { ...entry, price: Number(event.target.value) } : entry,
                          ),
                        }
                      })}
                      required
                      aria-label={`Harga paket ${item.name}`}
                    />
                  </SaField>
                ))}
              </div>
              {error && <div className="workspace-alert workspace-alert-error event-activation-form-message" role="alert">{error}</div>}
              {notice && <div className="workspace-alert workspace-alert-success event-activation-form-message" role="status">{notice}</div>}
              <div className="sa-form-actions event-activation-form-message">
                <button type="submit" className="sa-btn sa-btn-primary" disabled={saving}>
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
          <SaField label="Cari invoice, event, atau organizer" className="sa-field-grow">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nomor invoice, nama event, atau organizer" />
          </SaField>
          <div className="sa-filter-actions">
            <button type="submit" className="sa-btn sa-btn-primary">Terapkan</button>
            {(applied.status || applied.q) && (
              <button
                type="button"
                className="sa-btn sa-btn-quiet"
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
          <div className="sa-table-wrap">
            <table className="sa-table">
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
                    <td data-label="Invoice"><strong className="sa-cell-strong"><code>{payment.invoiceNumber}</code></strong><small>{payment.kind === 'INITIAL' ? 'Aktivasi awal' : 'Tagihan tambahan'}</small></td>
                    <td data-label="Event Organizer">{payment.organizer.name}</td>
                    <td data-label="Event">{payment.event.title}</td>
                    <td data-label="Kuota / Gate">{payment.ticketQuota.toLocaleString('id-ID')} tiket<small>{payment.gateAccountCount} akun Gate</small></td>
                    <td data-label="Nominal">{formatCurrency(payment.grossAmount)}</td>
                    <td data-label="Status"><StatusPill status={payment.status} /></td>
                    <td data-label="Tanggal">{formatDate(payment.createdAt)}</td>
                    <td data-label="Detail">
                      <button type="button" className="sa-link-btn" onClick={() => setSelected(payment)}>Lihat detail</button>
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
          <div className="sa-detail-head">
            <div>
              <span className="workspace-eyebrow">DETAIL INVOICE</span>
              <h2>{selected.invoiceNumber}</h2>
              <p>{selected.organizer.name} · {selected.event.title}</p>
            </div>
            <div className="sa-detail-head-actions">
              <StatusPill status={selected.status} />
              <button type="button" className="sa-btn sa-btn-quiet" onClick={() => setSelected(null)}>Tutup</button>
            </div>
          </div>
          <dl className="event-activation-costs">
            <div><dt>Kuota tiket</dt><dd>{selected.ticketQuota.toLocaleString('id-ID')}</dd></div>
            <div><dt>Kategori tiket</dt><dd>{selected.categoryCount}</dd></div>
            <div><dt>Akun Gate</dt><dd>{selected.gateAccountCount}</dd></div>
            <div><dt>Biaya penerbitan tiket</dt><dd>{formatCurrency(selected.ticketFee)}</dd></div>
            <div><dt>Aktivasi Gate System</dt><dd>{formatCurrency(selected.gateActivationFee)}</dd></div>
            <div><dt>Tambahan akun Gate</dt><dd>{formatCurrency(selected.additionalGateFee)}</dd></div>
            {selected.previousPaidAmount > 0 && (
              <div><dt>Biaya aktivasi sebelumnya</dt><dd>{formatCurrency(selected.previousPaidAmount)}</dd></div>
            )}
            <div className="event-activation-total">
              <dt>{selected.previousPaidAmount > 0 ? 'Tagihan tambahan' : 'Nominal invoice'}</dt>
              <dd>{formatCurrency(selected.grossAmount)}</dd>
            </div>
            <div><dt>Status pembayaran</dt><dd>{statusLabel(selected.status)}</dd></div>
            <div><dt>Tanggal transaksi</dt><dd>{formatDate(selected.createdAt)}</dd></div>
            <div><dt>ID transaksi gateway</dt><dd>{selected.transactionId ?? '-'}</dd></div>
            <div><dt>Metode pembayaran</dt><dd>{selected.paymentType ?? '-'}</dd></div>
          </dl>
          <details className="event-activation-snapshot">
            <summary>Snapshot harga dan rincian transaksi</summary>
            <pre>{JSON.stringify({ pricing: selected.pricingSnapshot, details: selected.detailsSnapshot }, null, 2)}</pre>
          </details>
        </SaCard>
      )}
    </WorkspacePage>
  )
}
