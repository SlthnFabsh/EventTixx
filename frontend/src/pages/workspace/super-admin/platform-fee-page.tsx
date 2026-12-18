import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../../api/client'
import { ArrowRightIcon } from '../../../components/icons'
import { WorkspaceSelect, type WorkspaceSelectOption } from '../../../components/workspace-select'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { CheckoutPricing, CommissionRule } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatBps, formatCurrency, formatDateOnly, patchData, postData } from '../../../features/workspace/workspace-api'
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
  eoCardListClass,
  eoCardMetaClass,
  eoCardTitleClass,
  eoCellStrongClass,
  eoFormActionsClass,
  eoFormGridClass,
  eoFormHintClass,
  eoFormInputClass,
  eoFormLabelClass,
  eoMetricClass,
  eoPageClass,
  eoPanelBodyClass,
  eoPanelClass,
  eoPanelDescClass,
  eoPanelHeadClass,
  eoPanelTitleClass,
  eoTableClass,
  eoTableWrapClass,
} from '../event-organizer/ui'
import { financeDetailSectionClass, financeDetailSectionTitleClass, financeErrorWrapClass, financePageActionClass } from './finance-ui'
import { taxBasisLabels } from './shared'

const scopeLabels: Record<string, string> = {
  GLOBAL: 'Global',
  ORGANIZER: 'Organizer',
  EVENT: 'Event',
}

const parsePercentToBps = (value: string) => {
  if (value.trim() === '') return null
  const number = Number(value)
  if (!Number.isFinite(number) || number < 0 || number > 100) return null
  return Math.round(number * 100)
}

const statsGridClass =
  'grid grid-cols-4 gap-3 [@media(max-width:1024px)]:grid-cols-2 [@media(max-width:680px)]:grid-cols-1'
const checkboxClass = 'h-4 w-4 accent-[#2877a8]'
const checkboxLabelClass = 'flex min-h-11 items-center gap-2 text-xs font-normal text-secondary'
const taxBasisOptions: WorkspaceSelectOption[] = [
  { value: 'TICKET_SUBTOTAL', label: 'Subtotal tiket' },
  { value: 'AFTER_DISCOUNT', label: 'Setelah diskon' },
  { value: 'AFTER_SERVICE_FEE', label: 'Setelah biaya layanan' },
]

type PricingForm = {
  serviceFee: string
  localTax: string
  taxBasis: string
  protectionEnabled: boolean
  protectionAmount: string
}

const formFromPricing = (pricing: CheckoutPricing): PricingForm => ({
  serviceFee: String(pricing.serviceFeeRateBps / 100),
  localTax: String(pricing.localTaxRateBps / 100),
  taxBasis: pricing.taxBasis,
  protectionEnabled: pricing.protectionEnabled,
  protectionAmount: String(pricing.protectionAmount),
})

export function SuperAdminPlatformFeePage() {
  const { user } = useAuth()
  const pricingQuery = useApiQuery<CheckoutPricing>('/admin/checkout-pricing')
  const rulesQuery = useApiQuery<CommissionRule[]>('/admin/commission-rules')

  const [pricingDraft, setPricingDraft] = useState<PricingForm | null>(null)
  const [pricingSaving, setPricingSaving] = useState(false)
  const [pricingError, setPricingError] = useState('')
  const [pricingNotice, setPricingNotice] = useState('')

  const [commissionName, setCommissionName] = useState('Komisi platform global')
  const [commissionPercentDraft, setCommissionPercentDraft] = useState<string | null>(null)
  const [commissionSaving, setCommissionSaving] = useState(false)
  const [commissionError, setCommissionError] = useState('')
  const [commissionNotice, setCommissionNotice] = useState('')

  const rules = rulesQuery.data ?? []
  const activeGlobal = rules.find((rule) => rule.scope === 'GLOBAL' && rule.isActive)
  const commissionPercent =
    commissionPercentDraft ??
    (activeGlobal ? String(activeGlobal.rateBps / 100) : rulesQuery.data ? '3' : '')

  if (!hasPermission(user, 'report.view_all') || !hasPermission(user, 'commission.manage')) {
    return <Navigate to="/workspace" replace />
  }

  const pricing = pricingQuery.data
  const pricingForm = pricing ? pricingDraft ?? formFromPricing(pricing) : null
  const rulesLoaded = Boolean(rulesQuery.data)

  const changePricing = (patch: Partial<PricingForm>) => {
    if (!pricing) return
    setPricingDraft((current) => ({ ...(current ?? formFromPricing(pricing)), ...patch }))
  }

  const savePricing = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setPricingError('')
    setPricingNotice('')
    if (!pricingForm) return
    const feeBps = parsePercentToBps(pricingForm.serviceFee)
    const taxBps = parsePercentToBps(pricingForm.localTax)
    if (pricingForm.protectionAmount.trim() === '') {
      setPricingError('Nominal perlindungan harus berupa angka 0 atau lebih.')
      return
    }
    const protection = Math.round(Number(pricingForm.protectionAmount))
    if (feeBps === null) {
      setPricingError('Biaya layanan harus berada di antara 0% dan 100%.')
      return
    }
    if (taxBps === null) {
      setPricingError('Pajak lokal harus berada di antara 0% dan 100%.')
      return
    }
    if (!Number.isFinite(protection) || protection < 0) {
      setPricingError('Nominal perlindungan harus berupa angka 0 atau lebih.')
      return
    }
    setPricingSaving(true)
    try {
      await patchData<CheckoutPricing>('/admin/checkout-pricing', {
        serviceFeeRateBps: feeBps,
        localTaxRateBps: taxBps,
        taxBasis: pricingForm.taxBasis,
        protectionEnabled: pricingForm.protectionEnabled,
        protectionAmount: protection,
      })
      setPricingDraft(null)
      setPricingNotice('Pengaturan biaya layanan dan pajak berhasil disimpan.')
      pricingQuery.reload()
    } catch (cause) {
      setPricingError(getErrorMessage(cause))
    } finally {
      setPricingSaving(false)
    }
  }

  const resetPricingForm = () => {
    setPricingDraft(null)
    setPricingError('')
    setPricingNotice('')
  }

  const saveCommission = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setCommissionError('')
    setCommissionNotice('')
    const rateBps = parsePercentToBps(commissionPercent)
    if (rateBps === null) {
      setCommissionError('Komisi platform harus berada di antara 0% dan 100%.')
      return
    }
    setCommissionSaving(true)
    try {
      if (activeGlobal) {
        await patchData<CommissionRule>(`/admin/commission-rules/${activeGlobal.id}`, { rateBps })
        setCommissionNotice('Komisi platform global berhasil diperbarui.')
      } else {
        await postData<CommissionRule>('/admin/commission-rules', {
          name: commissionName.trim() || 'Komisi platform global',
          scope: 'GLOBAL',
          rateBps,
          effectiveFrom: new Date().toISOString(),
          isActive: true,
        })
        setCommissionNotice('Aturan komisi global berhasil dibuat.')
        setCommissionName('Komisi platform global')
      }
      setCommissionPercentDraft(null)
      rulesQuery.reload()
    } catch (cause) {
      setCommissionError(getErrorMessage(cause))
    } finally {
      setCommissionSaving(false)
    }
  }

  return (
    <div className={eoPageClass}>
      <OrganizerPageHeader
        title="Platform Fee"
        description="Atur biaya layanan checkout, pajak lokal, perlindungan pembelian, dan komisi platform."
        action={
          <Link to="/workspace/reports" className={financePageActionClass}>
            Lihat laporan
            <ArrowRightIcon />
          </Link>
        }
      />

      <div className={statsGridClass}>
        <article className={eoMetricClass}>
          <span>Biaya Layanan</span>
          <strong>{pricing ? formatBps(pricing.serviceFeeRateBps) : '-'}</strong>
          <small>Dikenakan pada checkout tiket</small>
        </article>
        <article className={eoMetricClass}>
          <span>Pajak Lokal</span>
          <strong>{pricing ? formatBps(pricing.localTaxRateBps) : '-'}</strong>
          <small>
            {pricing ? (taxBasisLabels[pricing.taxBasis] ?? pricing.taxBasis) : 'Menunggu data'}
          </small>
        </article>
        <article className={eoMetricClass}>
          <span>Komisi Global</span>
          <strong>{activeGlobal ? formatBps(activeGlobal.rateBps) : '3%'}</strong>
          <small>{activeGlobal ? activeGlobal.name : 'Fallback sistem jika aturan belum dibuat'}</small>
        </article>
        <article className={eoMetricClass}>
          <span>Perlindungan</span>
          <strong>
            {pricing
              ? pricing.protectionEnabled
                ? formatCurrency(pricing.protectionAmount)
                : 'Nonaktif'
              : '-'}
          </strong>
          <small>Biaya perlindungan pembelian</small>
        </article>
      </div>

      <section className={eoPanelClass}>
        <div className={eoPanelHeadClass}>
          <div>
            <h2 className={eoPanelTitleClass}>Biaya layanan checkout</h2>
            <p className={eoPanelDescClass}>
              Nilai tersimpan dipakai untuk perhitungan biaya layanan, pajak lokal, dan perlindungan pada transaksi berikutnya.
            </p>
          </div>
        </div>

        {pricingQuery.loading && !pricing && (
          <OrganizerPanelLoading message="Memuat pengaturan biaya layanan..." />
        )}

        {!pricingQuery.loading && pricingQuery.error && (
          <div className={financeErrorWrapClass}>
            <OrganizerErrorState message={pricingQuery.error} onRetry={pricingQuery.reload} />
          </div>
        )}

        {!pricingQuery.loading && !pricingQuery.error && !pricing && (
          <OrganizerEmptyState
            title="Pengaturan belum tersedia"
            description="Pengaturan biaya layanan checkout belum dapat dimuat."
          />
        )}

        {pricing && pricingForm && (
          <form className={eoPanelBodyClass} onSubmit={(event) => void savePricing(event)}>
            <div className={eoFormGridClass}>
              <label className={eoFormLabelClass}>
                Biaya layanan (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={pricingForm.serviceFee}
                  onChange={(event) => changePricing({ serviceFee: event.target.value })}
                  required
                  className={eoFormInputClass}
                />
              </label>
              <label className={eoFormLabelClass}>
                Pajak lokal (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={pricingForm.localTax}
                  onChange={(event) => changePricing({ localTax: event.target.value })}
                  required
                  className={eoFormInputClass}
                />
              </label>
              <div className={eoFormLabelClass}>
                <span>Dasar perhitungan pajak</span>
                <WorkspaceSelect
                  value={pricingForm.taxBasis}
                  options={taxBasisOptions}
                  onChange={(nextTaxBasis) => changePricing({ taxBasis: nextTaxBasis })}
                  ariaLabel="Dasar perhitungan pajak"
                  className="w-full"
                />
              </div>
              <label className={eoFormLabelClass}>
                Nominal perlindungan (Rp)
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={pricingForm.protectionAmount}
                  onChange={(event) => changePricing({ protectionAmount: event.target.value })}
                  required
                  className={eoFormInputClass}
                />
              </label>
              <label className={checkboxLabelClass}>
                <input
                  type="checkbox"
                  checked={pricingForm.protectionEnabled}
                  onChange={(event) =>
                    changePricing({ protectionEnabled: event.target.checked })
                  }
                  className={checkboxClass}
                />
                <span>Aktifkan biaya perlindungan pembelian</span>
              </label>
            </div>

            {pricingError && (
              <p className={eoAlertErrorClass} role="alert">
                {pricingError}
              </p>
            )}
            {pricingNotice && (
              <p className={eoAlertSuccessClass} role="status">
                {pricingNotice}
              </p>
            )}

            <div className={eoFormActionsClass}>
              <button type="button" className={eoButtonSecondary} onClick={resetPricingForm}>
                Batalkan perubahan
              </button>
              <button type="submit" className={eoButtonPrimary} disabled={pricingSaving}>
                {pricingSaving ? 'Menyimpan...' : 'Simpan pengaturan'}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className={eoPanelClass}>
        <div className={eoPanelHeadClass}>
          <div>
            <h2 className={eoPanelTitleClass}>Komisi platform</h2>
            <p className={eoPanelDescClass}>
              Aturan global menjadi fallback saat event belum memiliki aturan komisi organizer atau event.
            </p>
          </div>
        </div>

        {rulesQuery.loading && !rulesLoaded && (
          <OrganizerPanelLoading message="Memuat aturan komisi..." />
        )}

        {!rulesQuery.loading && rulesQuery.error && (
          <div className={financeErrorWrapClass}>
            <OrganizerErrorState message={rulesQuery.error} onRetry={rulesQuery.reload} />
          </div>
        )}

        {!rulesQuery.loading && !rulesQuery.error && rulesLoaded && (
          <div className={eoPanelBodyClass}>
            <form className="grid gap-4" onSubmit={(event) => void saveCommission(event)}>
              <div className={eoFormGridClass}>
                {!activeGlobal && (
                  <label className={eoFormLabelClass}>
                    Nama aturan
                    <input
                      value={commissionName}
                      onChange={(event) => setCommissionName(event.target.value)}
                      required
                      minLength={2}
                      maxLength={100}
                      className={eoFormInputClass}
                    />
                  </label>
                )}
                <label className={eoFormLabelClass}>
                  Komisi platform global (%)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={commissionPercent}
                    onChange={(event) => setCommissionPercentDraft(event.target.value)}
                    required
                    className={eoFormInputClass}
                  />
                </label>
              </div>

              <p className={eoFormHintClass}>
                {activeGlobal
                  ? `Aturan aktif: ${activeGlobal.name}. Perubahan komisi berlaku untuk approval event berikutnya.`
                  : 'Belum ada aturan global aktif. Tanpa aturan, sistem memakai komisi fallback 3%.'}
              </p>

              {commissionError && (
                <p className={eoAlertErrorClass} role="alert">
                  {commissionError}
                </p>
              )}
              {commissionNotice && (
                <p className={eoAlertSuccessClass} role="status">
                  {commissionNotice}
                </p>
              )}

              <div className={eoFormActionsClass}>
                <button type="submit" className={eoButtonPrimary} disabled={commissionSaving}>
                  {commissionSaving
                    ? 'Menyimpan...'
                    : activeGlobal
                      ? 'Simpan komisi'
                      : 'Buat aturan global'}
                </button>
              </div>
            </form>

            {rules.length > 0 && (
              <div className={financeDetailSectionClass}>
                <h3 className={financeDetailSectionTitleClass}>Aturan komisi</h3>
                <div className={eoTableWrapClass}>
                  <table className={eoTableClass}>
                    <thead>
                      <tr>
                        <th>Nama</th>
                        <th>Scope</th>
                        <th>Target</th>
                        <th>Komisi</th>
                        <th>Berlaku</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rules.map((rule) => (
                        <tr key={rule.id}>
                          <td>
                            <strong className={eoCellStrongClass}>{rule.name}</strong>
                          </td>
                          <td>{scopeLabels[rule.scope] ?? rule.scope}</td>
                          <td>
                            {rule.scope === 'ORGANIZER'
                              ? rule.organizer?.name ?? 'Organizer tidak ditemukan'
                              : rule.scope === 'EVENT'
                                ? rule.event?.title ?? 'Event tidak ditemukan'
                                : 'Semua event'}
                          </td>
                          <td>{formatBps(rule.rateBps)}</td>
                          <td>
                            {formatDateOnly(rule.effectiveFrom)} s/d{' '}
                            {rule.effectiveTo ? formatDateOnly(rule.effectiveTo) : 'tanpa batas'}
                          </td>
                          <td>
                            <strong className={eoCellStrongClass}>
                              {rule.isActive ? 'Aktif' : 'Nonaktif'}
                            </strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className={eoCardListClass}>
                  {rules.map((rule) => (
                    <article key={rule.id} className={eoCardClass}>
                      <div className="flex items-start justify-between gap-3">
                        <div className={eoCardTitleClass}>
                          <strong>{rule.name}</strong>
                          <span>
                            {scopeLabels[rule.scope] ?? rule.scope}
                            {' - '}
                            {rule.scope === 'ORGANIZER'
                              ? rule.organizer?.name ?? 'Organizer tidak ditemukan'
                              : rule.scope === 'EVENT'
                                ? rule.event?.title ?? 'Event tidak ditemukan'
                                : 'Semua event'}
                          </span>
                        </div>
                        <strong className="flex-none text-[11px] font-semibold text-brand-navy">
                          {rule.isActive ? 'Aktif' : 'Nonaktif'}
                        </strong>
                      </div>
                      <div className={eoCardMetaClass}>
                        <span>Komisi {formatBps(rule.rateBps)}</span>
                      </div>
                      <div className={eoCardMetaClass}>
                        <span>
                          Berlaku {formatDateOnly(rule.effectiveFrom)} s/d{' '}
                          {rule.effectiveTo ? formatDateOnly(rule.effectiveTo) : 'tanpa batas'}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
