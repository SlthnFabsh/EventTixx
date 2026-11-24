import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { useAuth } from '../features/auth/auth-hook'
import {
  getAdminCheckoutPricing,
  updateAdminCheckoutPricing,
} from '../features/admin/checkout-pricing-api'
import type { CheckoutPricingSettings } from '../features/checkout/checkout-api'

type PricingForm = {
  serviceFeePercent: string
  localTaxPercent: string
  taxBasis: CheckoutPricingSettings['taxBasis']
  protectionEnabled: boolean
  protectionAmount: string
}

const toForm = (settings: CheckoutPricingSettings): PricingForm => ({
  serviceFeePercent: (settings.serviceFeeRateBps / 100).toString(),
  localTaxPercent: (settings.localTaxRateBps / 100).toString(),
  taxBasis: settings.taxBasis,
  protectionEnabled: settings.protectionEnabled,
  protectionAmount: settings.protectionAmount.toString(),
})

const isTaxBasis = (value: string): value is CheckoutPricingSettings['taxBasis'] =>
  value === 'TICKET_SUBTOTAL' ||
  value === 'AFTER_DISCOUNT' ||
  value === 'AFTER_SERVICE_FEE'

export function AdminCheckoutPricingPage() {
  const { user } = useAuth()
  const [form, setForm] = useState<PricingForm | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (user?.role !== 'SUPER_ADMIN') return
    let active = true
    getAdminCheckoutPricing()
      .then((settings) => {
        if (active) setForm(toForm(settings))
      })
      .catch((cause: unknown) => {
        if (active) setError(getErrorMessage(cause))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [user?.role])

  if (!user) {
    return <Navigate to="/login" state={{ from: '/workspace/checkout-pricing' }} replace />
  }
  if (user.role !== 'SUPER_ADMIN') {
    return <Navigate to="/workspace" replace />
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!form) return

    setSaving(true)
    setError('')
    setMessage('')
    try {
      const settings = await updateAdminCheckoutPricing({
        serviceFeeRateBps: Math.round(Number(form.serviceFeePercent) * 100),
        localTaxRateBps: Math.round(Number(form.localTaxPercent) * 100),
        taxBasis: form.taxBasis,
        protectionEnabled: form.protectionEnabled,
        protectionAmount: Number(form.protectionAmount),
      })
      setForm(toForm(settings))
      setMessage('Pengaturan harga checkout tersimpan.')
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="shell flow-page pricing-settings-page">
      <div className="pricing-settings-heading">
        <span className="eyebrow">SUPER ADMIN</span>
        <h1>Pengaturan harga checkout</h1>
        <p>Perubahan hanya berlaku untuk order baru. Rincian biaya pada order yang sudah dibuat tidak berubah.</p>
      </div>

      <div className="flow-card pricing-settings-card">
        {loading && <p role="status">Memuat pengaturan harga...</p>}
        {!loading && error && !form && <div className="notice-card notice-error" role="alert">{error}</div>}
        {!loading && form && (
          <form className="flow-form" onSubmit={handleSubmit}>
            <label>
              Service fee (%)
              <input
                type="number"
                min={0}
                max={100}
                step={0.01}
                value={form.serviceFeePercent}
                onChange={(event) => setForm({ ...form, serviceFeePercent: event.target.value })}
                required
              />
            </label>
            <label>
              Pajak lokal (%)
              <input
                type="number"
                min={0}
                max={100}
                step={0.01}
                value={form.localTaxPercent}
                onChange={(event) => setForm({ ...form, localTaxPercent: event.target.value })}
                required
              />
            </label>
            <label>
              Dasar perhitungan pajak
              <select
                value={form.taxBasis}
                onChange={(event) => {
                  if (isTaxBasis(event.target.value)) {
                    setForm({ ...form, taxBasis: event.target.value })
                  }
                }}
              >
                <option value="TICKET_SUBTOTAL">Subtotal tiket sebelum voucher</option>
                <option value="AFTER_DISCOUNT">Subtotal setelah diskon</option>
                <option value="AFTER_SERVICE_FEE">Subtotal setelah diskon + service fee</option>
              </select>
            </label>
            <label className="pricing-checkbox">
              <input
                type="checkbox"
                checked={form.protectionEnabled}
                onChange={(event) => setForm({ ...form, protectionEnabled: event.target.checked })}
              />
              Aktifkan proteksi tiket
            </label>
            <label>
              Biaya proteksi per tiket (Rp)
              <input
                type="number"
                min={0}
                step={1}
                value={form.protectionAmount}
                onChange={(event) => setForm({ ...form, protectionAmount: event.target.value })}
                required
              />
            </label>

            {error && <div className="notice-card notice-error" role="alert">{error}</div>}
            {message && <div className="notice-card status-success" role="status">{message}</div>}
            <button className="button button-primary flow-submit" type="submit" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan pengaturan'}
            </button>
          </form>
        )}
      </div>
    </section>
  )
}
