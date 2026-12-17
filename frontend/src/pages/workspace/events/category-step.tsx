import { useEffect, useState, type FormEvent } from 'react'
import { getErrorMessage } from '../../../api/client'
import {
  deleteData,
  formatCurrency,
  formatDate,
  getData,
  patchData,
  postData,
  statusLabel,
} from '../../../features/workspace/workspace-api'
import type { ManagedCategory } from './event-types'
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
  eventsSubformActionsClass,
  eventsSubformClass,
  eventsSubformHeadClass,
  wsAlertError,
  wsAlertSuccess,
  wsButtonPrimary,
  wsDangerTextButton,
  wsEmpty,
  wsMessage,
  wsStatusActive,
  wsStatusDraft,
  wsTextButton,
} from './shared'

type CategoryStepProps = {
  eventId: string
  eventStartAt: string
  editable: boolean
  activated: boolean
  onPaymentRequired: (paymentId: string) => void
  onActiveCountChange: (count: number) => void
  onLoadingChange: (loading: boolean) => void
  onChanged: () => void
}

const emptyForm = {
  name: '',
  price: '0',
  quota: '100',
  maxPerOrder: '5',
  saleStartAt: '',
  saleEndAt: '',
}

export function CategoryStep({
  eventId,
  eventStartAt,
  editable,
  activated,
  onPaymentRequired,
  onActiveCountChange,
  onLoadingChange,
  onChanged,
}: CategoryStepProps) {
  const [categories, setCategories] = useState<ManagedCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [editingId, setEditingId] = useState('')
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [busyCategoryId, setBusyCategoryId] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    onLoadingChange(true)
    getData<ManagedCategory[]>(`/manage/events/${eventId}/categories`)
      .then((items) => {
        if (!active) return
        setCategories(items)
        onActiveCountChange(items.filter((category) => category.isActive).length)
      })
      .catch((cause: unknown) => {
        if (active) setError(getErrorMessage(cause))
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
        onLoadingChange(false)
      })
    return () => {
      active = false
    }
  }, [eventId, reloadKey, onActiveCountChange, onLoadingChange])

  const reload = () => setReloadKey((key) => key + 1)

  const resetForm = () => {
    setEditingId('')
    setForm(emptyForm)
    setFormError('')
  }

  const startEdit = (category: ManagedCategory) => {
    setEditingId(category.id)
    setForm({
      name: category.name,
      price: String(category.price),
      quota: String(category.quota),
      maxPerOrder: String(category.maxPerOrder),
      saleStartAt: category.saleStartAt ? toDateTimeLocal(category.saleStartAt) : '',
      saleEndAt: category.saleEndAt ? toDateTimeLocal(category.saleEndAt) : '',
    })
    setFormError('')
    setNotice('')
  }

  const saveCategory = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault()
    setFormError('')
    setNotice('')
    const name = form.name.trim()
    if (!name) return setFormError('Nama kategori wajib diisi.')
    const price = Number(form.price)
    if (!Number.isInteger(price) || price < 0) return setFormError('Harga harus berupa angka bulat minimal 0.')
    const quota = Number(form.quota)
    if (!Number.isInteger(quota) || quota < 0) return setFormError('Kuota harus berupa angka bulat minimal 0.')
    const maxPerOrder = Number(form.maxPerOrder)
    if (!Number.isInteger(maxPerOrder) || maxPerOrder < 1) return setFormError('Maksimal per order minimal 1.')
    const saleStart = new Date(form.saleStartAt)
    const saleEnd = new Date(form.saleEndAt)
    if (Number.isNaN(saleStart.getTime()) || Number.isNaN(saleEnd.getTime())) {
      return setFormError('Jadwal penjualan wajib diisi.')
    }
    if (saleEnd <= saleStart) return setFormError('Waktu tutup penjualan harus setelah waktu mulai penjualan.')
    if (saleEnd > new Date(eventStartAt)) {
      return setFormError('Waktu tutup penjualan tidak boleh melewati waktu mulai event.')
    }
    setSaving(true)
    try {
      const payload = {
        name,
        price,
        quota,
        maxPerOrder,
        saleStartAt: saleStart.toISOString(),
        saleEndAt: saleEnd.toISOString(),
      }
      if (activated) {
        const change = await postData<{ requiresPayment: boolean; payment?: { id: string } }>(
          `/manage/events/${eventId}/activation/quota-changes`,
          editingId
            ? { categoryId: editingId, categoryChanges: payload }
            : { newCategory: payload },
        )
        if (change.requiresPayment && change.payment) {
          onPaymentRequired(change.payment.id)
          return
        }
        setNotice('Perubahan kategori tiket berhasil diterapkan.')
      } else if (editingId) {
        await patchData(`/manage/events/${eventId}/categories/${editingId}`, payload)
        setNotice('Perubahan kategori tiket berhasil disimpan.')
      } else {
        await postData(`/manage/events/${eventId}/categories`, payload)
        setNotice('Kategori tiket berhasil ditambahkan.')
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

  const deactivateCategory = async (category: ManagedCategory) => {
    setFormError('')
    setNotice('')
    setBusyCategoryId(category.id)
    try {
      if (activated) {
        const change = await postData<{ requiresPayment: boolean; payment?: { id: string } }>(
          `/manage/events/${eventId}/activation/quota-changes`,
          { categoryId: category.id, categoryChanges: { isActive: false } },
        )
        if (change.requiresPayment && change.payment) {
          onPaymentRequired(change.payment.id)
          return
        }
      } else {
        await deleteData(`/manage/events/${eventId}/categories/${category.id}`)
      }
      setNotice(`Kategori "${category.name}" dinonaktifkan.`)
      if (editingId === category.id) resetForm()
      reload()
      onChanged()
    } catch (cause) {
      setFormError(getErrorMessage(cause))
    } finally {
      setBusyCategoryId('')
    }
  }

  return (
    <div className={eventsStepBodyClass}>
      <div className={eventsStepIntroClass}>
        <h3>Kategori tiket</h3>
        <p>
          {editable
            ? activated
              ? 'Perubahan kuota setelah aktivasi akan dihitung sebagai selisih biaya, dan berlaku setelah pembayaran tambahan lunas.'
              : 'Tambahkan minimal satu kategori aktif. Kategori hanya tersimpan untuk event ini.'
            : 'Kategori tiket dikunci karena event sudah diajukan atau terbit. Kategori hanya dapat diubah saat event masih draft atau ditolak admin.'}
        </p>
      </div>

      {loading && <p className={wsMessage} role="status">Memuat kategori tiket...</p>}
      {error && <div className={wsAlertError} role="alert">{error}</div>}
      {formError && <div className={wsAlertError} role="alert">{formError}</div>}
      {notice && <div className={wsAlertSuccess} role="status">{notice}</div>}

      {!loading && !error && (
        <div className={eventsListClass}>
          {categories.length === 0 && (
            <p className={wsEmpty}>
              Belum ada kategori tiket untuk event ini. {editable ? 'Tambahkan kategori pertama di bawah.' : ''}
            </p>
          )}
          {categories.map((category) => (
            <div className={eventsRowClass} key={category.id}>
              <div className={eventsRowMainClass}>
                <strong>{category.name}</strong>
                <span>
                  {formatCurrency(category.price)} · kuota {category.quota} · terjual {category.sold + category.reserved}
                </span>
                <small>
                  Maks {category.maxPerOrder} per order
                  {category.saleStartAt && category.saleEndAt
                    ? ` · jual ${formatDate(category.saleStartAt)} sampai ${formatDate(category.saleEndAt)}`
                    : ''}
                </small>
              </div>
              <div className={eventsRowMetaClass}>
                <span className={category.isActive ? wsStatusActive : wsStatusDraft}>
                  {category.isActive ? statusLabel('ACTIVE') : 'Nonaktif'}
                </span>
                {editable && (
                  <div className={eventsRowActionsClass}>
                    <button
                      type="button"
                      className={wsTextButton}
                      onClick={() => startEdit(category)}
                      disabled={saving || busyCategoryId === category.id}
                    >
                      Ubah
                    </button>
                    {category.isActive && (
                      <button
                        type="button"
                        className={wsDangerTextButton}
                        onClick={() => void deactivateCategory(category)}
                        disabled={saving || busyCategoryId === category.id}
                      >
                        {busyCategoryId === category.id ? 'Memproses...' : 'Nonaktifkan'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {editable && !error && (
        <form className={eventsSubformClass} onSubmit={(formEvent) => void saveCategory(formEvent)}>
          <div className={eventsSubformHeadClass}>
            <h4 className="m-0 text-xs font-[650] text-brand-navy">{editingId ? 'Ubah kategori' : 'Tambah kategori'}</h4>
            {editingId && (
              <button type="button" className={wsTextButton} onClick={resetForm} disabled={saving}>
                Batal ubah
              </button>
            )}
          </div>
          <div className={eventsFormGridClass}>
            <label>
              Nama kategori
              <input
                value={form.name}
                onChange={(changeEvent) => setForm((current) => ({ ...current, name: changeEvent.target.value }))}
                minLength={1}
                maxLength={100}
                required
              />
            </label>
            <label>
              Harga (Rp)
              <input
                type="number"
                min={0}
                step={1}
                value={form.price}
                onChange={(changeEvent) => setForm((current) => ({ ...current, price: changeEvent.target.value }))}
                required
              />
            </label>
            <label>
              Kuota
              <input
                type="number"
                min={0}
                step={1}
                value={form.quota}
                onChange={(changeEvent) => setForm((current) => ({ ...current, quota: changeEvent.target.value }))}
                required
              />
            </label>
            <label>
              Maksimal per order
              <input
                type="number"
                min={1}
                step={1}
                value={form.maxPerOrder}
                onChange={(changeEvent) => setForm((current) => ({ ...current, maxPerOrder: changeEvent.target.value }))}
                required
              />
            </label>
            <label>
              Mulai penjualan
              <input
                type="datetime-local"
                value={form.saleStartAt}
                onChange={(changeEvent) => setForm((current) => ({ ...current, saleStartAt: changeEvent.target.value }))}
                required
              />
            </label>
            <label>
              Akhir penjualan
              <input
                type="datetime-local"
                value={form.saleEndAt}
                onChange={(changeEvent) => setForm((current) => ({ ...current, saleEndAt: changeEvent.target.value }))}
                required
              />
            </label>
          </div>
          <div className={eventsSubformActionsClass}>
            <button className={wsButtonPrimary} type="submit" disabled={saving}>
              {saving ? 'Menyimpan...' : editingId ? 'Simpan perubahan' : 'Tambah kategori'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
