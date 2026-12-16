import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../../api/client'
import { DataState, Notice, WorkspaceHeading, WorkspacePage } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { CheckoutPricing, CommissionRule } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatBps, formatCurrency, formatDateOnly, patchData, postData } from '../../../features/workspace/workspace-api'
import { SaCard, SaCardHead, SaField, SaStatCard, taxBasisLabels } from './shared'

const scopeLabels: Record<string, string> = {
  GLOBAL: 'Global',
  ORGANIZER: 'Organizer',
  EVENT: 'Event',
}

const parsePercentToBps = (value: string) => {
  const number = Number(value)
  if (!Number.isFinite(number) || number < 0 || number > 100) return null
  return Math.round(number * 100)
}

export function SuperAdminPlatformFeePage() {
  const { user } = useAuth()
  const pricingQuery = useApiQuery<CheckoutPricing>('/admin/checkout-pricing')
  const rulesQuery = useApiQuery<CommissionRule[]>('/admin/commission-rules')

  const [serviceFee, setServiceFee] = useState('')
  const [localTax, setLocalTax] = useState('')
  const [taxBasis, setTaxBasis] = useState('TICKET_SUBTOTAL')
  const [protectionEnabled, setProtectionEnabled] = useState(false)
  const [protectionAmount, setProtectionAmount] = useState('0')
  const [pricingSaving, setPricingSaving] = useState(false)
  const [pricingError, setPricingError] = useState('')
  const [pricingNotice, setPricingNotice] = useState('')

  const [commissionName, setCommissionName] = useState('Komisi platform global')
  const [commissionPercent, setCommissionPercent] = useState('')
  const [commissionSaving, setCommissionSaving] = useState(false)
  const [commissionError, setCommissionError] = useState('')
  const [commissionNotice, setCommissionNotice] = useState('')

  useEffect(() => {
    const pricing = pricingQuery.data
    if (!pricing) return
    setServiceFee(String(pricing.serviceFeeRateBps / 100))
    setLocalTax(String(pricing.localTaxRateBps / 100))
    setTaxBasis(pricing.taxBasis)
    setProtectionEnabled(pricing.protectionEnabled)
    setProtectionAmount(String(pricing.protectionAmount))
  }, [pricingQuery.data])

  const rules = rulesQuery.data ?? []
  const activeGlobal = rules.find((rule) => rule.scope === 'GLOBAL' && rule.isActive)

  useEffect(() => {
    if (activeGlobal) {
      setCommissionPercent(String(activeGlobal.rateBps / 100))
    } else if (rulesQuery.data) {
      setCommissionPercent('5')
    }
  }, [activeGlobal, rulesQuery.data])

  if (!hasPermission(user, 'report.view_all') || !hasPermission(user, 'commission.manage')) {
    return <Navigate to="/workspace" replace />
  }

  const pricing = pricingQuery.data

  const savePricing = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setPricingError('')
    setPricingNotice('')
    const feeBps = parsePercentToBps(serviceFee)
    const taxBps = parsePercentToBps(localTax)
    const protection = Math.round(Number(protectionAmount))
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
        taxBasis,
        protectionEnabled,
        protectionAmount: protection,
      })
      setPricingNotice('Pengaturan biaya layanan dan pajak berhasil disimpan.')
      pricingQuery.reload()
    } catch (cause) {
      setPricingError(getErrorMessage(cause))
    } finally {
      setPricingSaving(false)
    }
  }

  const resetPricingForm = () => {
    if (!pricing) return
    setServiceFee(String(pricing.serviceFeeRateBps / 100))
    setLocalTax(String(pricing.localTaxRateBps / 100))
    setTaxBasis(pricing.taxBasis)
    setProtectionEnabled(pricing.protectionEnabled)
    setProtectionAmount(String(pricing.protectionAmount))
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
      }
      rulesQuery.reload()
    } catch (cause) {
      setCommissionError(getErrorMessage(cause))
    } finally {
      setCommissionSaving(false)
    }
  }

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="PENDAPATAN PLATFORM"
        title="Platform Fee"
        description="Atur biaya layanan checkout, pajak lokal, perlindungan pembelian, dan komisi platform."
        aside={
          <Link to="/workspace/reports" className="sa-btn sa-btn-outline">
            Lihat laporan
          </Link>
        }
      />

      <div className="sa-stats-grid">
        <SaStatCard
          label="Biaya Layanan"
          value={pricing ? formatBps(pricing.serviceFeeRateBps) : '-'}
          hint="Dikenakan pada checkout tiket"
          tone="blue"
        />
        <SaStatCard
          label="Pajak Lokal"
          value={pricing ? formatBps(pricing.localTaxRateBps) : '-'}
          hint={pricing ? (taxBasisLabels[pricing.taxBasis] ?? pricing.taxBasis) : 'Menunggu data'}
          tone="amber"
        />
        <SaStatCard
          label="Komisi Global"
          value={activeGlobal ? formatBps(activeGlobal.rateBps) : '5%'}
          hint={activeGlobal ? activeGlobal.name : 'Fallback sistem jika aturan belum dibuat'}
          tone="green"
        />
        <SaStatCard
          label="Perlindungan"
          value={pricing ? (pricing.protectionEnabled ? formatCurrency(pricing.protectionAmount) : 'Nonaktif') : '-'}
          hint="Biaya perlindungan pembelian"
          tone="slate"
        />
      </div>

      <SaCard>
        <SaCardHead
          title="Biaya layanan checkout"
          description="Nilai tersimpan dipakai untuk perhitungan biaya layanan, pajak lokal, dan perlindungan pada transaksi berikutnya."
        />
        <DataState loading={pricingQuery.loading} error={pricingQuery.error} empty={!pricing}>
          {pricing && (
            <form className="sa-form-grid" onSubmit={(event) => void savePricing(event)}>
              <SaField label="Biaya layanan (%)">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={serviceFee}
                  onChange={(event) => setServiceFee(event.target.value)}
                  required
                />
              </SaField>
              <SaField label="Pajak lokal (%)">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={localTax}
                  onChange={(event) => setLocalTax(event.target.value)}
                  required
                />
              </SaField>
              <SaField label="Dasar perhitungan pajak">
                <select value={taxBasis} onChange={(event) => setTaxBasis(event.target.value)}>
                  <option value="TICKET_SUBTOTAL">Subtotal tiket</option>
                  <option value="AFTER_DISCOUNT">Setelah diskon</option>
                  <option value="AFTER_SERVICE_FEE">Setelah biaya layanan</option>
                </select>
              </SaField>
              <SaField label="Nominal perlindungan (Rp)">
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={protectionAmount}
                  onChange={(event) => setProtectionAmount(event.target.value)}
                  required
                />
              </SaField>
              <label className="sa-check-field">
                <input
                  type="checkbox"
                  checked={protectionEnabled}
                  onChange={(event) => setProtectionEnabled(event.target.checked)}
                />
                <span>Aktifkan biaya perlindungan pembelian</span>
              </label>
              <div className="sa-form-actions">
                <button type="button" className="sa-btn sa-btn-quiet" onClick={resetPricingForm}>
                  Batalkan perubahan
                </button>
                <button type="submit" className="sa-btn sa-btn-primary" disabled={pricingSaving}>
                  {pricingSaving ? 'Menyimpan...' : 'Simpan pengaturan'}
                </button>
              </div>
            </form>
          )}
        </DataState>
        <Notice message={pricingError} tone="error" />
        <Notice message={pricingNotice} />
      </SaCard>

      <SaCard>
        <SaCardHead
          title="Komisi platform"
          description="Aturan global menjadi fallback saat event belum memiliki aturan komisi organizer atau event."
        />
        <DataState loading={rulesQuery.loading} error={rulesQuery.error}>
          <>
            <form className="sa-form-inline" onSubmit={(event) => void saveCommission(event)}>
              {!activeGlobal && (
                <SaField label="Nama aturan" className="sa-field-grow">
                  <input
                    value={commissionName}
                    onChange={(event) => setCommissionName(event.target.value)}
                    required
                    minLength={2}
                    maxLength={100}
                  />
                </SaField>
              )}
              <SaField label="Komisi platform global (%)">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={commissionPercent}
                  onChange={(event) => setCommissionPercent(event.target.value)}
                  required
                />
              </SaField>
              <button type="submit" className="sa-btn sa-btn-primary" disabled={commissionSaving}>
                {commissionSaving
                  ? 'Menyimpan...'
                  : activeGlobal
                    ? 'Simpan komisi'
                    : 'Buat aturan global'}
              </button>
            </form>
            <p className="sa-form-hint">
              {activeGlobal
                ? `Aturan aktif: ${activeGlobal.name}. Perubahan komisi berlaku untuk approval event berikutnya.`
                : 'Belum ada aturan global aktif. Tanpa aturan, sistem memakai komisi fallback 5%.'}
            </p>
            <Notice message={commissionError} tone="error" />
            <Notice message={commissionNotice} />

            {rules.length > 0 && (
              <div className="sa-table-wrap sa-spaced-top">
                <table className="sa-table sa-table-compact">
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
                        <td data-label="Nama">{rule.name}</td>
                        <td data-label="Scope">{scopeLabels[rule.scope] ?? rule.scope}</td>
                        <td data-label="Target">
                          {rule.scope === 'ORGANIZER'
                            ? rule.organizer?.name ?? 'Organizer tidak ditemukan'
                            : rule.scope === 'EVENT'
                              ? rule.event?.title ?? 'Event tidak ditemukan'
                              : 'Semua event'}
                        </td>
                        <td data-label="Komisi">{formatBps(rule.rateBps)}</td>
                        <td data-label="Berlaku">
                          {formatDateOnly(rule.effectiveFrom)} s/d{' '}
                          {rule.effectiveTo ? formatDateOnly(rule.effectiveTo) : 'tanpa batas'}
                        </td>
                        <td data-label="Status">
                          <span className={`sa-badge ${rule.isActive ? 'is-active' : ''}`}>
                            {rule.isActive ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        </DataState>
      </SaCard>
    </WorkspacePage>
  )
}
