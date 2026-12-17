import { useEffect, useState, type FormEvent } from 'react'
import { getErrorMessage } from '../../../api/client'
import {
  deleteData,
  formatCurrency,
  formatDate,
  getData,
  patchData,
  postData,
} from '../../../features/workspace/workspace-api'
import type { ManagedVoucher, PageResult } from './event-types'
import { toDateTimeLocal } from './event-types'
import {
  eventsFormGridClass,
  eventsListClass,
  eventsRowActionsClass,
  eventsRowClass,
  eventsRowMainClass,
  eventsRowMetaClass,
  eventsStepBodyClass,
  eventsStepIntroClass,
  eventsStepIntroRowClass,
  eventsSubformActionsClass,
  eventsSubformClass,
  eventsSubformHeadClass,
  wsAlertError,
  wsAlertSuccess,
  wsButtonPrimary,
  wsButtonSecondary,
  wsDangerTextButton,
  wsEmpty,
  wsMessage,
  wsStatusActive,
  wsStatusDraft,
  wsTextButton,
} from './shared'

type VoucherStepProps = {
  eventId: string
  onChanged: () => void
  onSkip: () => void
}

const emptyForm = {
  code: '',
  discountType: 'PERCENT' as 'PERCENT' | 'FIXED',
  discountValue: '',
  startAt: '',
  endAt: '',
}

export function VoucherStep({ eventId, onChanged, onSkip }: VoucherStepProps) {
  const [vouchers, setVouchers] = useState<ManagedVoucher[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [editingId, setEditingId] = useState('')
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [busyVoucherId, setBusyVoucherId] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getData<PageResult<ManagedVoucher>>(`/manage/vouchers?eventId=${encodeURIComponent(eventId)}&limit=50`)
      .then((result) => {
        if (active) setVouchers(result.items)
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
  }, [eventId, reloadKey])

  const reload = () => setReloadKey((key) => key + 1)

  const resetForm = () => {
    setEditingId('')
    setForm(emptyForm)
    setFormError('')
  }

  const startEdit = (voucher: ManagedVoucher) => {
    setEditingId(voucher.id)
    setForm({
      code: voucher.code,
      discountType: voucher.discountType,
      discountValue: String(voucher.discountValue),
      startAt: toDateTimeLocal(voucher.startAt),
      endAt: toDateTimeLocal(voucher.endAt),
    })
    setFormError('')
    setNotice('')
  }

  const saveVoucher = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault()
    setFormError('')
    setNotice('')
    const trimmedCode = form.code.trim()
    if (!trimmedCode) return setFormError('Kode voucher wajib diisi.')
    if (trimmedCode.length < 3) return setFormError('Kode voucher minimal 3 karakter.')
    if (trimmedCode.length > 32) return setFormError('Kode voucher maksimal 32 karakter.')
    if (!/^[A-Za-z0-9_-]+$/.test(trimmedCode)) {
      return setFormError('Kode voucher hanya boleh berisi huruf, angka, tanda hubung, atau garis bawah.')
    }
    if (!form.discountValue.trim()) return setFormError('Nilai diskon wajib diisi.')
    const discountValue = Number(form.discountValue)
    if (!Number.isInteger(discountValue) || discountValue < 1) {
      return setFormError('Nilai diskon minimal 1.')
    }
    if (form.discountType === 'PERCENT' && discountValue > 100) {
      return setFormError('Nilai diskon persentase maksimal 100%.')
    }
    if (!form.startAt) return setFormError('Tanggal mulai wajib diisi.')
    if (!form.endAt) return setFormError('Tanggal berakhir wajib diisi.')
    const startAt = new Date(form.startAt)
    const endAt = new Date(form.endAt)
    if (Number.isNaN(startAt.getTime())) return setFormError('Tanggal mulai tidak valid.')
    if (Number.isNaN(endAt.getTime())) return setFormError('Tanggal berakhir tidak valid.')
    if (endAt <= startAt) return setFormError('Waktu berakhir harus setelah waktu mulai.')

    setSaving(true)
    try {
      const payload = {
        code: trimmedCode,
        discountType: form.discountType,
        discountValue,
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
      }
      if (editingId) {
        await patchData(`/manage/vouchers/${editingId}`, payload)
        setNotice('Perubahan voucher berhasil disimpan.')
      } else {
        await postData('/manage/vouchers', {
          ...payload,
          eventId,
          isActive: true,
          memberOnly: false,
          minPurchase: 0,
        })
        setNotice('Voucher berhasil ditambahkan.')
      }
      resetForm()
      reload()
      onChanged()
    } catch (cause) {
      setFormError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const deactivateVoucher = async (voucher: ManagedVoucher) => {
    setFormError('')
    setNotice('')
    setBusyVoucherId(voucher.id)
    try {
      await deleteData(`/manage/vouchers/${voucher.id}`)
      setNotice(`Voucher "${voucher.code}" dinonaktifkan.`)
      if (editingId === voucher.id) resetForm()
      reload()
      onChanged()
    } catch (cause) {
      setFormError(getErrorMessage(cause))
    } finally {
      setBusyVoucherId('')
    }
  }

  return (
    <div className={eventsStepBodyClass}>
      <div className={`${eventsStepIntroClass} ${eventsStepIntroRowClass}`}>
        <div>
          <h3>Voucher event (opsional)</h3>
          <p>
            Langkah ini opsional. Tambahkan voucher bila perlu, atau lewati jika event tidak memakai voucher.
            Semua voucher otomatis terkait ke event ini.
          </p>
        </div>
        <button type="button" className={wsButtonSecondary} onClick={onSkip}>
          Lewati, tanpa voucher
        </button>
      </div>

      {loading && <p className={wsMessage} role="status">Memuat voucher event...</p>}
      {error && <div className={wsAlertError} role="alert">{error}</div>}
      {formError && <div className={wsAlertError} role="alert">{formError}</div>}
      {notice && <div className={wsAlertSuccess} role="status">{notice}</div>}

      {!loading && !error && (
        <div className={eventsListClass}>
          {vouchers.length === 0 && (
            <p className={wsEmpty}>Belum ada voucher untuk event ini.</p>
          )}
          {vouchers.map((voucher) => (
            <div className={eventsRowClass} key={voucher.id}>
              <div className={eventsRowMainClass}>
                <strong>{voucher.code}</strong>
                <span>
                  {voucher.discountType === 'PERCENT'
                    ? `${voucher.discountValue}%`
                    : formatCurrency(voucher.discountValue)}
                  {' · '}
                  {formatDate(voucher.startAt)} sampai {formatDate(voucher.endAt)}
                </span>
                <small>
                  Terpakai {voucher.used}
                  {voucher.quota !== null ? ` dari ${voucher.quota}` : ' tanpa batas kuota'}
                </small>
              </div>
              <div className={eventsRowMetaClass}>
                <span className={voucher.isActive ? wsStatusActive : wsStatusDraft}>
                  {voucher.isActive ? 'Aktif' : 'Nonaktif'}
                </span>
                <div className={eventsRowActionsClass}>
                  <button
                    type="button"
                    className={wsTextButton}
                    onClick={() => startEdit(voucher)}
                    disabled={saving || busyVoucherId === voucher.id}
                  >
                    Ubah
                  </button>
                  {voucher.isActive && (
                    <button
                      type="button"
                      className={wsDangerTextButton}
                      onClick={() => void deactivateVoucher(voucher)}
                      disabled={saving || busyVoucherId === voucher.id}
                    >
                      {busyVoucherId === voucher.id ? 'Memproses...' : 'Nonaktifkan'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {!error && (
        <form className={eventsSubformClass} onSubmit={(formEvent) => void saveVoucher(formEvent)}>
          <div className={eventsSubformHeadClass}>
            <h4 className="m-0 text-xs font-[650] text-brand-navy">{editingId ? 'Ubah voucher' : 'Tambah voucher'}</h4>
            {editingId && (
              <button type="button" className={wsTextButton} onClick={resetForm} disabled={saving}>
                Batal ubah
              </button>
            )}
          </div>
          <div className={eventsFormGridClass}>
            <label>
              Kode voucher
              <input
                value={form.code}
                onChange={(changeEvent) => setForm((current) => ({ ...current, code: changeEvent.target.value }))}
                minLength={3}
                maxLength={32}
                pattern="[A-Za-z0-9_\-]+"
                title="Kode voucher 3 sampai 32 karakter, hanya huruf, angka, tanda hubung, atau garis bawah."
                required
              />
            </label>
            <label>
              Jenis diskon
              <select
                value={form.discountType}
                onChange={(changeEvent) => setForm((current) => ({
                  ...current,
                  discountType: changeEvent.target.value as 'PERCENT' | 'FIXED',
                  discountValue: '',
                }))}
              >
                <option value="PERCENT">Persentase</option>
                <option value="FIXED">Nominal rupiah</option>
              </select>
            </label>
            <label>
              {form.discountType === 'PERCENT' ? 'Nilai diskon (%)' : 'Nilai diskon (Rp)'}
              <input
                type="number"
                min={1}
                max={form.discountType === 'PERCENT' ? 100 : undefined}
                step={1}
                placeholder={form.discountType === 'PERCENT' ? 'Contoh: 10' : 'Contoh: 10000'}
                value={form.discountValue}
                onChange={(changeEvent) => setForm((current) => ({ ...current, discountValue: changeEvent.target.value }))}
                required
              />
            </label>
            <label>
              Mulai
              <input
                type="datetime-local"
                value={form.startAt}
                onChange={(changeEvent) => setForm((current) => ({ ...current, startAt: changeEvent.target.value }))}
                required
              />
            </label>
            <label>
              Berakhir
              <input
                type="datetime-local"
                value={form.endAt}
                onChange={(changeEvent) => setForm((current) => ({ ...current, endAt: changeEvent.target.value }))}
                required
              />
            </label>
          </div>
          <div className={eventsSubformActionsClass}>
            <button className={wsButtonPrimary} type="submit" disabled={saving}>
              {saving ? 'Menyimpan...' : editingId ? 'Simpan perubahan' : 'Tambah voucher'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
