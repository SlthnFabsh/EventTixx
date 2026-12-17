import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { apiClient, getErrorMessage, resolveAssetUrl } from '../../../api/client'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import {
  wsAlertError,
  wsAlertSuccess,
  wsButtonPrimary,
  wsButtonSecondary,
  wsDangerTextButton,
  wsEmpty,
  wsMessage,
  wsTextButton,
} from '../events/shared'
import {
  formatCurrency,
  formatDate,
  POSTER_ACCEPT,
  statusPillClass,
  toDateTimeLocal,
  type ManagedCategory,
  type ManagedEvent,
  type ManagerData,
  uploadPoster,
  validatePosterFile,
  wsCategoryActionsClass,
  wsCategoryListClass,
  wsCategoryManagerClass,
  wsCategoryNameClass,
  wsCategoryRowClass,
  wsEventActionsClass,
  wsEventBodyClass,
  wsEventCardClass,
  wsEventCardEditingClass,
  wsEventEditActionsClass,
  wsEventSlugClass,
  wsEventThumbClass,
  wsFieldWideClass,
  wsFormGridClass,
  wsFormGridTightClass,
  wsHeadingClass,
  wsHeadingTextClass,
  wsHeadingTitleClass,
  wsHintClass,
  wsListClass,
  wsMetricsCompactClass,
  wsMetricClass,
  wsPanelClass,
  wsPosterEmptyClass,
  wsPosterFieldClass,
  wsPosterPreviewClass,
  wsRoleSelectClass,
  wsSecondaryHeadingClass,
  wsSectionHeadingClass,
  wsStaffActionsClass,
  wsStaffFormClass,
  wsStaffHeadingClass,
  wsStaffListClass,
  wsStaffPanelClass,
  wsStaffRowClass,
  wsTableClass,
  wsTableWrapClass,
} from './shared'

type EventOrganizerWorkspaceProps = {
  data: ManagerData | null
  loading: boolean
  error: string
  onReload: () => void
}

export function EventOrganizerWorkspace({ data, loading, error, onReload }: EventOrganizerWorkspaceProps) {
  const { user } = useAuth()
  const [title, setTitle] = useState('')
  const [venueName, setVenueName] = useState('')
  const [city, setCity] = useState('')
  const [startAt, setStartAt] = useState('')
  const [endAt, setEndAt] = useState('')
  const [description, setDescription] = useState('')
  const [voucherCode, setVoucherCode] = useState('')
  const [voucherEventId, setVoucherEventId] = useState('')
  const [discountType, setDiscountType] = useState<'PERCENT' | 'FIXED'>('PERCENT')
  const [discountValue, setDiscountValue] = useState('')
  const [voucherStartAt, setVoucherStartAt] = useState('')
  const [voucherEndAt, setVoucherEndAt] = useState('')
  const [categoryEventId, setCategoryEventId] = useState('')
  const [categoryName, setCategoryName] = useState('')
  const [categoryPrice, setCategoryPrice] = useState('0')
  const [categoryQuota, setCategoryQuota] = useState('100')
  const [categoryMaxPerOrder, setCategoryMaxPerOrder] = useState('5')
  const [categorySaleStartAt, setCategorySaleStartAt] = useState('')
  const [categorySaleEndAt, setCategorySaleEndAt] = useState('')
  const [editingEventId, setEditingEventId] = useState('')
  const [editTitle, setEditTitle] = useState('')
  const [editVenueName, setEditVenueName] = useState('')
  const [editCity, setEditCity] = useState('')
  const [editVenueAddress, setEditVenueAddress] = useState('')
  const [editStartAt, setEditStartAt] = useState('')
  const [editEndAt, setEditEndAt] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [createPosterFile, setCreatePosterFile] = useState<File | null>(null)
  const [createPosterPreview, setCreatePosterPreview] = useState('')
  const [createPosterInputKey, setCreatePosterInputKey] = useState(0)
  const [editPosterFile, setEditPosterFile] = useState<File | null>(null)
  const [editPosterPreview, setEditPosterPreview] = useState('')
  const [editPosterRemoved, setEditPosterRemoved] = useState(false)
  const [editPosterInputKey, setEditPosterInputKey] = useState(0)
  const [editingCategoryId, setEditingCategoryId] = useState('')
  const [editCategoryName, setEditCategoryName] = useState('')
  const [editCategoryPrice, setEditCategoryPrice] = useState('')
  const [editCategoryQuota, setEditCategoryQuota] = useState('')
  const [editCategoryMaxPerOrder, setEditCategoryMaxPerOrder] = useState('')
  const [editCategorySaleStartAt, setEditCategorySaleStartAt] = useState('')
  const [editCategorySaleEndAt, setEditCategorySaleEndAt] = useState('')
  const [staffEventId, setStaffEventId] = useState('')
  const [assignOfficerId, setAssignOfficerId] = useState('')
  const [staffBusy, setStaffBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => () => {
    if (createPosterPreview) URL.revokeObjectURL(createPosterPreview)
  }, [createPosterPreview])

  useEffect(() => () => {
    if (editPosterPreview) URL.revokeObjectURL(editPosterPreview)
  }, [editPosterPreview])

  const handleCreatePosterChange = (changeEvent: ChangeEvent<HTMLInputElement>) => {
    const file = changeEvent.target.files?.[0] ?? null
    if (!file) {
      if (createPosterPreview) URL.revokeObjectURL(createPosterPreview)
      setCreatePosterFile(null)
      setCreatePosterPreview('')
      return
    }
    const validationError = validatePosterFile(file)
    if (validationError) {
      setActionError(validationError)
      setNotice('')
      if (createPosterPreview) URL.revokeObjectURL(createPosterPreview)
      setCreatePosterFile(null)
      setCreatePosterPreview('')
      setCreatePosterInputKey((key) => key + 1)
      return
    }
    if (createPosterPreview) URL.revokeObjectURL(createPosterPreview)
    setActionError('')
    setNotice('')
    setCreatePosterFile(file)
    setCreatePosterPreview(URL.createObjectURL(file))
  }

  const clearCreatePoster = () => {
    if (createPosterPreview) URL.revokeObjectURL(createPosterPreview)
    setCreatePosterFile(null)
    setCreatePosterPreview('')
    setCreatePosterInputKey((key) => key + 1)
  }

  const handleEditPosterChange = (changeEvent: ChangeEvent<HTMLInputElement>) => {
    const file = changeEvent.target.files?.[0] ?? null
    if (!file) return
    const validationError = validatePosterFile(file)
    if (validationError) {
      setActionError(validationError)
      setNotice('')
      setEditPosterInputKey((key) => key + 1)
      return
    }
    if (editPosterPreview) URL.revokeObjectURL(editPosterPreview)
    setActionError('')
    setNotice('')
    setEditPosterRemoved(false)
    setEditPosterFile(file)
    setEditPosterPreview(URL.createObjectURL(file))
  }

  const removeEditPoster = () => {
    if (editPosterPreview) URL.revokeObjectURL(editPosterPreview)
    setEditPosterFile(null)
    setEditPosterPreview('')
    setEditPosterRemoved(true)
    setEditPosterInputKey((key) => key + 1)
  }

  const createEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const start = new Date(startAt)
    const end = new Date(endAt)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      setActionError('Waktu mulai dan waktu selesai wajib diisi.')
      setNotice('')
      return
    }
    if (end <= start) {
      setActionError('Waktu selesai harus setelah waktu mulai.')
      setNotice('')
      return
    }
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      const uploadedPosterUrl = createPosterFile ? await uploadPoster(createPosterFile) : null
      await apiClient.post('/manage/events', {
        title,
        venueName,
        city,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(uploadedPosterUrl ? { posterUrl: uploadedPosterUrl } : {}),
      })
      setTitle('')
      setVenueName('')
      setCity('')
      setStartAt('')
      setEndAt('')
      setDescription('')
      if (createPosterPreview) URL.revokeObjectURL(createPosterPreview)
      setCreatePosterFile(null)
      setCreatePosterPreview('')
      setCreatePosterInputKey((key) => key + 1)
      setNotice('Event berhasil dibuat sebagai draft.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const startEditEvent = (event: ManagedEvent) => {
    setEditingCategoryId('')
    setStaffEventId('')
    setEditingEventId(event.id)
    setEditTitle(event.title)
    setEditVenueName(event.venueName)
    setEditCity(event.city)
    setEditVenueAddress(event.venueAddress ?? '')
    setEditStartAt(toDateTimeLocal(event.startAt))
    setEditEndAt(event.endAt ? toDateTimeLocal(event.endAt) : '')
    setEditDescription(event.description ?? '')
    if (editPosterPreview) URL.revokeObjectURL(editPosterPreview)
    setEditPosterFile(null)
    setEditPosterPreview('')
    setEditPosterRemoved(false)
    setEditPosterInputKey((key) => key + 1)
    setActionError('')
    setNotice('')
  }

  const cancelEditEvent = () => {
    setEditingEventId('')
    if (editPosterPreview) URL.revokeObjectURL(editPosterPreview)
    setEditPosterFile(null)
    setEditPosterPreview('')
    setEditPosterRemoved(false)
    setEditPosterInputKey((key) => key + 1)
    setActionError('')
  }

  const saveEventEdit = async (formEvent: FormEvent<HTMLFormElement>, eventId: string) => {
    formEvent.preventDefault()
    const start = new Date(editStartAt)
    const end = new Date(editEndAt)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      setActionError('Waktu mulai dan waktu selesai wajib diisi.')
      setNotice('')
      return
    }
    if (end <= start) {
      setActionError('Waktu selesai harus setelah waktu mulai.')
      setNotice('')
      return
    }
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      const posterUrl = editPosterFile
        ? await uploadPoster(editPosterFile)
        : editPosterRemoved
          ? null
          : undefined
      await apiClient.patch(`/manage/events/${eventId}`, {
        title: editTitle.trim(),
        venueName: editVenueName.trim(),
        city: editCity.trim(),
        venueAddress: editVenueAddress.trim() ? editVenueAddress.trim() : null,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
        description: editDescription.trim() ? editDescription.trim() : null,
        ...(posterUrl !== undefined ? { posterUrl } : {}),
      })
      setEditingEventId('')
      if (editPosterPreview) URL.revokeObjectURL(editPosterPreview)
      setEditPosterFile(null)
      setEditPosterPreview('')
      setEditPosterRemoved(false)
      setNotice('Perubahan event berhasil disimpan.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const startEditCategory = (category: ManagedCategory) => {
    setEditingEventId('')
    setStaffEventId('')
    setEditingCategoryId(category.id)
    setEditCategoryName(category.name)
    setEditCategoryPrice(String(category.price))
    setEditCategoryQuota(String(category.quota))
    setEditCategoryMaxPerOrder(String(category.maxPerOrder))
    setEditCategorySaleStartAt(category.saleStartAt ? toDateTimeLocal(category.saleStartAt) : '')
    setEditCategorySaleEndAt(category.saleEndAt ? toDateTimeLocal(category.saleEndAt) : '')
    setActionError('')
    setNotice('')
  }

  const cancelEditCategory = () => {
    setEditingCategoryId('')
    setActionError('')
  }

  const saveCategoryEdit = async (formEvent: FormEvent<HTMLFormElement>, eventId: string, categoryId: string) => {
    formEvent.preventDefault()
    const saleStart = new Date(editCategorySaleStartAt)
    const saleEnd = new Date(editCategorySaleEndAt)
    if (Number.isNaN(saleStart.getTime()) || Number.isNaN(saleEnd.getTime())) {
      setActionError('Jadwal penjualan wajib diisi.')
      setNotice('')
      return
    }
    if (saleEnd <= saleStart) {
      setActionError('Waktu tutup penjualan harus setelah waktu mulai penjualan.')
      setNotice('')
      return
    }
    const selectedEvent = data?.events?.find((item) => item.id === eventId)
    if (selectedEvent && saleEnd > new Date(selectedEvent.startAt)) {
      setActionError('Waktu tutup penjualan tidak boleh melewati waktu mulai event.')
      setNotice('')
      return
    }
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await apiClient.patch(`/manage/events/${eventId}/categories/${categoryId}`, {
        name: editCategoryName.trim(),
        price: Number(editCategoryPrice),
        quota: Number(editCategoryQuota),
        maxPerOrder: Number(editCategoryMaxPerOrder),
        saleStartAt: saleStart.toISOString(),
        saleEndAt: saleEnd.toISOString(),
      })
      setEditingCategoryId('')
      setNotice('Perubahan kategori tiket berhasil disimpan.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const createVoucher = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const failValidation = (message: string) => {
      setActionError(message)
      setNotice('')
    }

    const trimmedCode = voucherCode.trim()
    if (!trimmedCode) return failValidation('Kode voucher wajib diisi.')
    if (trimmedCode.length < 3) return failValidation('Kode voucher minimal 3 karakter.')
    if (trimmedCode.length > 32) return failValidation('Kode voucher maksimal 32 karakter.')
    if (!/^[A-Za-z0-9_-]+$/.test(trimmedCode)) {
      return failValidation('Kode voucher hanya boleh berisi huruf, angka, tanda hubung, atau garis bawah.')
    }
    if (!activeVoucherEventId) return failValidation('Event wajib dipilih.')
    if (!discountType) return failValidation('Jenis diskon wajib dipilih.')
    if (!discountValue.trim()) return failValidation('Nilai diskon wajib diisi.')
    const parsedDiscount = Number(discountValue)
    if (!Number.isFinite(parsedDiscount) || parsedDiscount < 1) {
      return failValidation('Nilai diskon minimal 1.')
    }
    if (discountType === 'PERCENT' && parsedDiscount > 100) {
      return failValidation('Nilai diskon persentase maksimal 100%.')
    }
    if (!voucherStartAt) return failValidation('Tanggal mulai wajib diisi.')
    if (!voucherEndAt) return failValidation('Tanggal berakhir wajib diisi.')
    const startDate = new Date(voucherStartAt)
    const endDate = new Date(voucherEndAt)
    if (Number.isNaN(startDate.getTime())) return failValidation('Tanggal mulai tidak valid.')
    if (Number.isNaN(endDate.getTime())) return failValidation('Tanggal berakhir tidak valid.')
    if (endDate <= startDate) return failValidation('Waktu berakhir harus setelah waktu mulai.')

    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await apiClient.post('/manage/vouchers', {
        code: trimmedCode,
        eventId: activeVoucherEventId,
        discountType,
        discountValue: parsedDiscount,
        startAt: startDate.toISOString(),
        endAt: endDate.toISOString(),
        isActive: true,
        memberOnly: false,
        minPurchase: 0,
      })
      setVoucherCode('')
      setDiscountValue('')
      setVoucherStartAt('')
      setVoucherEndAt('')
      setNotice('Voucher berhasil dibuat.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const createCategory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!activeCategoryEventId) return
    const saleStart = new Date(categorySaleStartAt)
    const saleEnd = new Date(categorySaleEndAt)
    if (Number.isNaN(saleStart.getTime()) || Number.isNaN(saleEnd.getTime())) {
      setActionError('Jadwal penjualan wajib diisi.')
      setNotice('')
      return
    }
    if (saleEnd <= saleStart) {
      setActionError('Waktu tutup penjualan harus setelah waktu mulai penjualan.')
      setNotice('')
      return
    }
    const selectedEvent = events.find((item) => item.id === activeCategoryEventId)
    if (selectedEvent && saleEnd > new Date(selectedEvent.startAt)) {
      setActionError('Waktu tutup penjualan tidak boleh melewati waktu mulai event.')
      setNotice('')
      return
    }
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await apiClient.post(`/manage/events/${activeCategoryEventId}/categories`, {
        name: categoryName,
        price: Number(categoryPrice),
        quota: Number(categoryQuota),
        maxPerOrder: Number(categoryMaxPerOrder),
        saleStartAt: saleStart.toISOString(),
        saleEndAt: saleEnd.toISOString(),
      })
      setCategoryName('')
      setCategorySaleStartAt('')
      setCategorySaleEndAt('')
      setNotice('Kategori tiket berhasil dibuat.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const updateEventStatus = async (eventId: string, status: string) => {
    setActionError('')
    setNotice('')
    try {
      await apiClient.patch(`/manage/events/${eventId}`, { status })
      setNotice(`Status event diperbarui menjadi ${status}.`)
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    }
  }

  const submitEventForReview = async (eventId: string) => {
    setActionError('')
    setNotice('')
    try {
      await apiClient.post(`/manage/events/${eventId}/submit`)
      setNotice('Event diajukan. Admin akan meninjau sebelum event terbit.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    }
  }

  const openStaffPanel = (event: ManagedEvent) => {
    setEditingEventId('')
    setEditingCategoryId('')
    setStaffEventId((current) => (current === event.id ? '' : event.id))
    setAssignOfficerId('')
    setActionError('')
    setNotice('')
  }

  const assignGateOfficer = async (formEvent: FormEvent<HTMLFormElement>, eventId: string) => {
    formEvent.preventDefault()
    if (!assignOfficerId) {
      setActionError('Pilih Gate Officer yang akan ditugaskan.')
      setNotice('')
      return
    }
    setStaffBusy(true)
    setActionError('')
    setNotice('')
    try {
      await apiClient.post(`/manage/events/${eventId}/staff`, { userId: assignOfficerId })
      setAssignOfficerId('')
      setNotice('Gate Officer berhasil ditugaskan ke event.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setStaffBusy(false)
    }
  }

  const unassignGateOfficer = async (eventId: string, userId: string) => {
    setStaffBusy(true)
    setActionError('')
    setNotice('')
    try {
      await apiClient.delete(`/manage/events/${eventId}/staff/${userId}`)
      setNotice('Penugasan Gate Officer dicabut.')
      onReload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setStaffBusy(false)
    }
  }

  const activeVoucherEventId = voucherEventId || data?.events?.[0]?.id || ''
  const activeCategoryEventId = categoryEventId || data?.events?.[0]?.id || ''
  const events = data?.events ?? []
  const gateOfficers = data?.gateOfficers ?? []
  const availableGateOfficers = (event: ManagedEvent) => {
    const assignedIds = new Set((event.staff ?? []).map((assignment) => assignment.userId))
    return gateOfficers.filter((officer) => !assignedIds.has(officer.id))
  }
  const activeCategoryEvent = events.find((event) => event.id === activeCategoryEventId)
  const canEditCategories = Boolean(activeCategoryEvent && ['DRAFT', 'REJECTED'].includes(activeCategoryEvent.status))
  const vouchers = data?.vouchers?.items ?? []
  const categoryEvents = events.filter((event) => data?.categories[event.id] !== undefined)

  return (
    <>
      <header className={wsHeadingClass} id="overview">
        <div>
          <span>OPERASIONAL EVENT</span>
          {user?.role === 'SUPER_ADMIN'
            ? <h2 className={wsSecondaryHeadingClass}>Pengelolaan event</h2>
            : <h1 className={wsHeadingTitleClass}>Kelola event Anda</h1>}
          <p className={wsHeadingTextClass}>{user?.role === 'SUPER_ADMIN'
            ? 'Kelola event dan voucher di seluruh sistem.'
            : 'Event Organizer mengelola event milik organisasi tempat akunnya terdaftar.'}</p>
        </div>
      </header>
      {loading && <p className={wsMessage} role="status">Memuat event dan voucher...</p>}
      {error && <div className={wsAlertError} role="alert">{error}</div>}
      {actionError && <div className={wsAlertError} role="alert">{actionError}</div>}
      {notice && <div className={wsAlertSuccess} role="status">{notice}</div>}
      {data && (
        <>
          <section className={wsMetricsCompactClass}>
            {data.events && <article className={wsMetricClass}>
              <span>{user?.role === 'SUPER_ADMIN' ? 'Event terdaftar' : 'Event dikelola'}</span>
              <strong>{data.events.length}</strong>
              <small>{user?.role === 'SUPER_ADMIN' ? 'Semua event' : 'Event milik organizer Anda'}</small>
            </article>}
            {data.vouchers && <article className={wsMetricClass}><span>Voucher</span><strong>{data.vouchers.pagination.total}</strong><small>Voucher yang dibuat</small></article>}
          </section>
          {data.events && <section className={wsPanelClass} id="events">
            <div className={wsSectionHeadingClass}>
              <div>
                <span>KATALOG EVENT</span>
                <h2>Event yang dikelola</h2>
                <p className={wsHintClass}>Status event berpindah otomatis mengikuti waktu mulai dan waktu selesai. Tombol Mulai event dan Selesaikan event tetap bisa dipakai untuk menjalankan lebih awal.</p>
              </div>
            </div>
            <div className={wsListClass}>
              {events.map((event) => {
                const isEditing = editingEventId === event.id
                const editPosterSrc = editPosterPreview || (!editPosterRemoved ? resolveAssetUrl(event.posterUrl) : null)
                return (
                <article className={isEditing ? wsEventCardEditingClass : wsEventCardClass} key={event.id}>
                  {isEditing ? (
                    <form className={wsFormGridTightClass} onSubmit={(formEvent) => void saveEventEdit(formEvent, event.id)}>
                      <label>Nama event<input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} minLength={3} maxLength={200} required /></label>
                      <label>Venue<input value={editVenueName} onChange={(event) => setEditVenueName(event.target.value)} minLength={2} maxLength={200} required /></label>
                      <label>Kota<input value={editCity} onChange={(event) => setEditCity(event.target.value)} minLength={2} maxLength={100} required /></label>
                      <label>Waktu mulai<input type="datetime-local" value={editStartAt} onChange={(event) => setEditStartAt(event.target.value)} required /></label>
                      <label>Waktu selesai<input type="datetime-local" value={editEndAt} onChange={(event) => setEditEndAt(event.target.value)} required /></label>
                      <label>Alamat venue (opsional)<input value={editVenueAddress} onChange={(event) => setEditVenueAddress(event.target.value)} maxLength={500} /></label>
                      <label className={wsFieldWideClass}>Deskripsi<textarea value={editDescription} onChange={(event) => setEditDescription(event.target.value)} maxLength={10000} rows={3} /></label>
                      <div className={wsPosterFieldClass}>
                        <label htmlFor={`edit-event-poster-${event.id}`}>Poster event</label>
                        {editPosterSrc ? (
                          <div className={wsPosterPreviewClass}>
                            <img src={editPosterSrc} alt="Pratinjau poster event" width="120" height="160" />
                            <button
                              className={wsDangerTextButton}
                              type="button"
                              onClick={removeEditPoster}
                              disabled={saving}
                            >
                              Hapus poster
                            </button>
                          </div>
                        ) : (
                          <p className={wsPosterEmptyClass}>Belum ada poster untuk event ini.</p>
                        )}
                        <input
                          key={editPosterInputKey}
                          id={`edit-event-poster-${event.id}`}
                          type="file"
                          accept={POSTER_ACCEPT}
                          onChange={handleEditPosterChange}
                          disabled={saving}
                        />
                        <small>
                          {editPosterRemoved && !editPosterFile ? 'Poster akan dihapus setelah perubahan disimpan. ' : ''}
                          Format JPG, PNG, atau WebP. Ukuran maksimal 2 MB.
                        </small>
                      </div>
                      <div className={wsEventEditActionsClass}>
                        <button className={wsButtonPrimary} type="submit" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan perubahan'}</button>
                        <button className={wsButtonSecondary} type="button" onClick={cancelEditEvent} disabled={saving}>Batal</button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className={wsEventBodyClass}>
                        {event.posterUrl && (
                          <img
                            className={wsEventThumbClass}
                            src={resolveAssetUrl(event.posterUrl) ?? undefined}
                            alt=""
                            width="56"
                            height="56"
                            loading="lazy"
                          />
                        )}
                        <div>
                          <span className={statusPillClass(event.status)}>{event.status}</span>
                          <h3>{event.title}</h3>
                          <p>{event.venueName}, {event.city}</p>
                          <small>{formatDate(event.startAt)}{event.endAt ? ` sampai ${formatDate(event.endAt)}` : ' · waktu selesai belum diatur'}</small>
                        {hasPermission(user, 'event.update') && <div className={wsEventActionsClass}>
                          <button
                            className={wsTextButton}
                            type="button"
                            aria-expanded={staffEventId === event.id}
                            aria-controls={`staff-panel-${event.id}`}
                            onClick={() => openStaffPanel(event)}
                          >
                            Atur Gate Officer
                          </button>
                          {['DRAFT', 'REJECTED'].includes(event.status) && (
                            <button className={wsTextButton} type="button" onClick={() => startEditEvent(event)}>
                              Edit event
                            </button>
                          )}
                          {event.status === 'DRAFT' && (
                            <button
                              className={wsTextButton}
                              type="button"
                              disabled={!data.categories[event.id]?.some((category) => category.isActive)}
                              onClick={() => void submitEventForReview(event.id)}
                            >
                              Ajukan review
                            </button>
                          )}
                          {event.status === 'REJECTED' && (
                            <button className={wsTextButton} type="button" onClick={() => void submitEventForReview(event.id)}>
                              Ajukan review ulang
                            </button>
                          )}
                          {event.status === 'PUBLISHED' && (
                            <button className={wsTextButton} type="button" onClick={() => void updateEventStatus(event.id, 'ONGOING')}>
                              Mulai event
                            </button>
                          )}
                          {event.status === 'ONGOING' && (
                            <button className={wsTextButton} type="button" onClick={() => void updateEventStatus(event.id, 'FINISHED')}>
                              Selesaikan event
                            </button>
                          )}
                          {['DRAFT', 'PUBLISHED', 'ONGOING'].includes(event.status) && (
                            <button className={wsDangerTextButton} type="button" onClick={() => void updateEventStatus(event.id, 'CANCELLED')}>
                              Batalkan
                            </button>
                          )}
                        </div>}
                        {staffEventId === event.id && (
                          <div className={wsStaffPanelClass} id={`staff-panel-${event.id}`}>
                            <div className={wsStaffHeadingClass}>
                              <strong>Gate Officer event</strong>
                              <small>Hanya petugas yang ditugaskan di sini yang dapat memindai tiket event ini lewat aplikasi mobile.</small>
                            </div>
                            <div className={wsStaffListClass}>
                              {(event.staff ?? []).map((assignment) => (
                                <div className={wsStaffRowClass} key={assignment.userId}>
                                  <div>
                                    <strong>{assignment.user.name}</strong>
                                    <small>{assignment.user.email}{assignment.user.status !== 'ACTIVE' ? ' · akun nonaktif' : ''}</small>
                                  </div>
                                  <button
                                    className={wsDangerTextButton}
                                    type="button"
                                    disabled={staffBusy}
                                    onClick={() => void unassignGateOfficer(event.id, assignment.userId)}
                                  >
                                    Cabut
                                  </button>
                                </div>
                              ))}
                              {(event.staff ?? []).length === 0 && (
                                <p className={wsEmpty}>Belum ada Gate Officer yang ditugaskan ke event ini.</p>
                              )}
                            </div>
                            {availableGateOfficers(event).length > 0 ? (
                              <form className={wsStaffFormClass} onSubmit={(formEvent) => void assignGateOfficer(formEvent, event.id)}>
                                <label>
                                  Gate Officer
                                  <select value={assignOfficerId} onChange={(selectEvent) => setAssignOfficerId(selectEvent.target.value)} required>
                                    <option value="">Pilih Gate Officer</option>
                                    {availableGateOfficers(event).map((officer) => (
                                      <option key={officer.id} value={officer.id}>{officer.name} ({officer.email})</option>
                                    ))}
                                  </select>
                                </label>
                                <button className={wsButtonPrimary} type="submit" disabled={staffBusy || !assignOfficerId}>
                                  {staffBusy ? 'Memproses...' : 'Tugaskan'}
                                </button>
                              </form>
                            ) : (
                              <p className={wsEmpty}>
                                {gateOfficers.length === 0
                                  ? 'Belum ada akun Gate Officer aktif. Minta Super Admin membuat akun staff dengan role Gate Officer.'
                                  : 'Semua akun Gate Officer aktif sudah ditugaskan ke event ini.'}
                              </p>
                            )}
                            <div className={wsStaffActionsClass}>
                              <button
                                className={wsButtonSecondary}
                                type="button"
                                onClick={() => {
                                  setStaffEventId('')
                                  setAssignOfficerId('')
                                }}
                              >
                                Tutup
                              </button>
                            </div>
                          </div>
                        )}
                        {event.status === 'PENDING_REVIEW' && (
                          <small>Menunggu review admin. Perubahan event ditahan sampai admin memutuskan.</small>
                        )}
                        {event.status === 'REJECTED' && event.reviewNote && (
                          <small>Catatan admin: {event.reviewNote}</small>
                        )}
                        {event.status === 'DRAFT' && !data.categories[event.id]?.some((category) => category.isActive) && (
                          <small>Tambahkan kategori tiket aktif sebelum mengajukan review.</small>
                        )}
                        </div>
                      </div>
                      <span className={wsEventSlugClass}>{event.slug}</span>
                    </>
                  )}
                </article>
                )
              })}
              {events.length === 0 && <p className={wsEmpty}>Belum ada event. Buat draft event pertama Anda.</p>}
            </div>
            {hasPermission(user, 'event.create') && (user?.role === 'SUPER_ADMIN' || user?.organizer?.status === 'VERIFIED') && <form className={wsFormGridClass} onSubmit={createEvent}>
              <label>Nama event<input value={title} onChange={(event) => setTitle(event.target.value)} minLength={3} maxLength={200} required /></label>
              <label>Venue<input value={venueName} onChange={(event) => setVenueName(event.target.value)} minLength={2} required /></label>
              <label>Kota<input value={city} onChange={(event) => setCity(event.target.value)} minLength={2} required /></label>
              <label>Waktu mulai<input type="datetime-local" value={startAt} onChange={(event) => setStartAt(event.target.value)} required /></label>
              <label>
                Waktu selesai
                <input
                  type="datetime-local"
                  value={endAt}
                  onChange={(event) => {
                    setEndAt(event.target.value)
                    event.currentTarget.setCustomValidity('')
                  }}
                  onInvalid={(event) => {
                    const input = event.currentTarget
                    if (input.validity.valueMissing) {
                      input.setCustomValidity('Waktu selesai event wajib diisi.')
                    } else {
                      input.setCustomValidity('')
                    }
                  }}
                  required
                />
              </label>
              <label className={wsFieldWideClass}>Deskripsi<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={10000} rows={3} /></label>
              <div className={wsPosterFieldClass}>
                <label htmlFor="create-event-poster">Poster event (opsional)</label>
                <input
                  key={createPosterInputKey}
                  id="create-event-poster"
                  type="file"
                  accept={POSTER_ACCEPT}
                  onChange={handleCreatePosterChange}
                  disabled={saving}
                />
                <small>Format JPG, PNG, atau WebP. Ukuran maksimal 2 MB.</small>
                {createPosterPreview && (
                  <div className={wsPosterPreviewClass}>
                    <img src={createPosterPreview} alt="Pratinjau poster event" width="120" height="160" />
                    <button
                      className={wsDangerTextButton}
                      type="button"
                      onClick={clearCreatePoster}
                      disabled={saving}
                    >
                      Hapus pilihan
                    </button>
                  </div>
                )}
              </div>
              <button className={wsButtonPrimary} type="submit" disabled={saving}>{saving ? 'Membuat event...' : 'Buat draft event'}</button>
            </form>}
            {hasPermission(user, 'event.create') && user?.role !== 'SUPER_ADMIN' && user?.organizer?.status !== 'VERIFIED' && (
              <p className={wsHintClass}>
                {user?.organizer
                  ? 'Organizer Anda belum terverifikasi. Event baru dapat dibuat setelah admin menyetujui organizer.'
                  : 'Akun ini belum terhubung ke organizer. Daftar sebagai organizer untuk membuat event.'}
              </p>
            )}
            {hasPermission(user, 'ticket_category.manage') && categoryEvents.length > 0 && (
              <div className={wsCategoryManagerClass}>
                <div className={wsSectionHeadingClass}>
                  <div><span>KATEGORI TIKET</span><h2>Atur tiket event</h2></div>
                  <label className={wsRoleSelectClass}>
                    Event
                    <select
                      value={activeCategoryEventId}
                      onChange={(event) => {
                        setCategoryEventId(event.target.value)
                        setEditingCategoryId('')
                      }}
                    >
                      {categoryEvents.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
                    </select>
                  </label>
                </div>
                <div className={wsCategoryListClass}>
                  {(data.categories[activeCategoryEventId] ?? []).map((category) => (
                    editingCategoryId === category.id ? (
                      <form className={wsFormGridTightClass} key={category.id} onSubmit={(formEvent) => void saveCategoryEdit(formEvent, activeCategoryEventId, category.id)}>
                        <label>Nama kategori<input value={editCategoryName} onChange={(event) => setEditCategoryName(event.target.value)} maxLength={100} required /></label>
                        <label>Harga tiket (Rp)<input type="number" min={0} value={editCategoryPrice} onChange={(event) => setEditCategoryPrice(event.target.value)} required /></label>
                        <label>Kuota<input type="number" min={0} value={editCategoryQuota} onChange={(event) => setEditCategoryQuota(event.target.value)} required /></label>
                        <label>Maksimal per order<input type="number" min={1} max={100} value={editCategoryMaxPerOrder} onChange={(event) => setEditCategoryMaxPerOrder(event.target.value)} required /></label>
                        <label>Mulai penjualan<input type="datetime-local" value={editCategorySaleStartAt} onChange={(event) => setEditCategorySaleStartAt(event.target.value)} required /></label>
                        <label>Tutup penjualan<input type="datetime-local" value={editCategorySaleEndAt} onChange={(event) => setEditCategorySaleEndAt(event.target.value)} required /></label>
                        <div className={wsEventEditActionsClass}>
                          <button className={wsButtonPrimary} type="submit" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan kategori'}</button>
                          <button className={wsButtonSecondary} type="button" onClick={cancelEditCategory} disabled={saving}>Batal</button>
                        </div>
                      </form>
                    ) : (
                      <div className={wsCategoryRowClass} key={category.id}>
                        <div className={wsCategoryNameClass}>
                          <strong>{category.name}</strong>
                          <small>{category.saleStartAt && category.saleEndAt
                            ? `${formatDate(category.saleStartAt)} sampai ${formatDate(category.saleEndAt)}`
                            : 'Jadwal penjualan belum diatur'}</small>
                        </div>
                        <span>{formatCurrency(category.price)}</span>
                        <span>{category.sold + category.reserved} / {category.quota} terpakai atau dipesan</span>
                        <div className={wsCategoryActionsClass}>
                          <span>{category.isActive ? 'Aktif' : 'Nonaktif'}</span>
                          {canEditCategories && hasPermission(user, 'ticket_category.manage') && (
                            <button className={wsTextButton} type="button" onClick={() => startEditCategory(category)}>Edit</button>
                          )}
                        </div>
                      </div>
                    )
                  ))}
                  {(data.categories[activeCategoryEventId] ?? []).length === 0 && (
                    <p className={wsEmpty}>Belum ada kategori tiket untuk event ini.</p>
                  )}
                </div>
                <form className={wsFormGridClass} onSubmit={createCategory}>
                  <label>Nama kategori<input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} maxLength={100} required /></label>
                  <label>Harga tiket (Rp)<input type="number" min={0} value={categoryPrice} onChange={(event) => setCategoryPrice(event.target.value)} required /></label>
                  <label>Kuota<input type="number" min={0} value={categoryQuota} onChange={(event) => setCategoryQuota(event.target.value)} required /></label>
                  <label>Maksimal per order<input type="number" min={1} max={100} value={categoryMaxPerOrder} onChange={(event) => setCategoryMaxPerOrder(event.target.value)} required /></label>
                  <label>
                    Mulai penjualan
                    <input
                      type="datetime-local"
                      value={categorySaleStartAt}
                      onChange={(event) => {
                        setCategorySaleStartAt(event.target.value)
                        event.currentTarget.setCustomValidity('')
                      }}
                      onInvalid={(event) => {
                        const input = event.currentTarget
                        if (input.validity.valueMissing) {
                          input.setCustomValidity('Waktu mulai penjualan wajib diisi.')
                        } else {
                          input.setCustomValidity('')
                        }
                      }}
                      required
                    />
                  </label>
                  <label>
                    Tutup penjualan
                    <input
                      type="datetime-local"
                      value={categorySaleEndAt}
                      onChange={(event) => {
                        setCategorySaleEndAt(event.target.value)
                        event.currentTarget.setCustomValidity('')
                      }}
                      onInvalid={(event) => {
                        const input = event.currentTarget
                        if (input.validity.valueMissing) {
                          input.setCustomValidity('Waktu tutup penjualan wajib diisi.')
                        } else {
                          input.setCustomValidity('')
                        }
                      }}
                      required
                    />
                  </label>
                  <button className={wsButtonPrimary} type="submit" disabled={saving}>{saving ? 'Membuat kategori...' : 'Tambah kategori'}</button>
                </form>
              </div>
            )}
          </section>}
          {data.vouchers && <section className={wsPanelClass} id="vouchers">
            <div className={wsSectionHeadingClass}>
              <div>
                <span>PROMOSI</span>
                <h2>Voucher event</h2>
                <p>{user?.role === 'EVENT_ORGANIZER'
                  ? 'Voucher hanya dapat dipakai pada event yang dikelola akun ini.'
                  : 'Pilih event yang terkait dengan voucher.'}</p>
              </div>
            </div>
            <div className={wsTableWrapClass}>
              <table className={wsTableClass}>
                <thead><tr><th>Kode</th><th>Event</th><th>Diskon</th><th>Status</th><th>Periode</th></tr></thead>
                <tbody>
                  {vouchers.map((voucher) => (
                    <tr key={voucher.id}>
                      <td>{voucher.code}</td>
                      <td>{events.find((event) => event.id === voucher.eventId)?.title ?? 'Event tidak ditemukan'}</td>
                      <td>{voucher.discountType === 'PERCENT' ? `${voucher.discountValue}%` : formatCurrency(voucher.discountValue)}</td>
                      <td><span className={statusPillClass(voucher.isActive ? 'ACTIVE' : 'SUSPENDED')}>{voucher.isActive ? 'ACTIVE' : 'NONAKTIF'}</span></td>
                      <td>{formatDate(voucher.startAt)}<small>{formatDate(voucher.endAt)}</small></td>
                    </tr>
                  ))}
                  {vouchers.length === 0 && <tr><td colSpan={5}>Belum ada voucher untuk event ini.</td></tr>}
                </tbody>
              </table>
            </div>
            {events.length > 0 ? (
              <form className={wsFormGridClass} onSubmit={createVoucher}>
                <label>Kode voucher
                  <input
                    value={voucherCode}
                    onChange={(event) => {
                      setVoucherCode(event.target.value)
                      event.currentTarget.setCustomValidity('')
                    }}
                    onInvalid={(event) => {
                      const input = event.currentTarget
                      if (input.validity.valueMissing) {
                        input.setCustomValidity('Kode voucher wajib diisi.')
                      } else if (input.validity.tooShort) {
                        input.setCustomValidity('Kode voucher minimal 3 karakter.')
                      } else if (input.validity.patternMismatch) {
                        input.setCustomValidity('Kode voucher hanya boleh berisi huruf, angka, tanda hubung, atau garis bawah.')
                      } else {
                        input.setCustomValidity('')
                      }
                    }}
                    minLength={3}
                    maxLength={32}
                    pattern="[A-Za-z0-9_-]+"
                    title="Kode voucher 3 sampai 32 karakter, hanya huruf, angka, tanda hubung, atau garis bawah."
                    required
                  />
                </label>
                <label>Event
                  <select
                    value={activeVoucherEventId}
                    onChange={(event) => {
                      setVoucherEventId(event.target.value)
                      event.currentTarget.setCustomValidity('')
                    }}
                    onInvalid={(event) => {
                      event.currentTarget.setCustomValidity('Event wajib dipilih.')
                    }}
                    required
                  >
                    {events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
                  </select>
                </label>
                <label>Jenis diskon
                  <select
                    value={discountType}
                    onChange={(event) => {
                      setDiscountType(event.target.value as typeof discountType)
                      setDiscountValue('')
                    }}
                    required
                  >
                    <option value="PERCENT">Persentase</option><option value="FIXED">Nominal rupiah</option>
                  </select>
                </label>
                <label>
                  {discountType === 'PERCENT' ? 'Nilai diskon (%)' : 'Nilai diskon (Rp)'}
                  <input
                    type="number"
                    min={1}
                    max={discountType === 'PERCENT' ? 100 : undefined}
                    placeholder={discountType === 'PERCENT' ? 'Contoh: 10' : 'Contoh: 10000'}
                    value={discountValue}
                    onChange={(event) => {
                      setDiscountValue(event.target.value)
                      event.currentTarget.setCustomValidity('')
                    }}
                    onInvalid={(event) => {
                      const input = event.currentTarget
                      if (input.validity.valueMissing) {
                        input.setCustomValidity('Nilai diskon wajib diisi.')
                      } else if (input.validity.rangeUnderflow) {
                        input.setCustomValidity('Nilai diskon minimal 1.')
                      } else if (input.validity.rangeOverflow) {
                        input.setCustomValidity('Nilai diskon persentase maksimal 100%.')
                      } else {
                        input.setCustomValidity('')
                      }
                    }}
                    required
                  />
                </label>
                <label>Mulai
                  <input
                    type="datetime-local"
                    value={voucherStartAt}
                    onChange={(event) => {
                      setVoucherStartAt(event.target.value)
                      event.currentTarget.setCustomValidity('')
                    }}
                    onInvalid={(event) => {
                      const input = event.currentTarget
                      input.setCustomValidity(
                        input.validity.valueMissing ? 'Tanggal mulai wajib diisi.' : 'Tanggal mulai tidak valid.',
                      )
                    }}
                    required
                  />
                </label>
                <label>Berakhir
                  <input
                    type="datetime-local"
                    value={voucherEndAt}
                    onChange={(event) => {
                      setVoucherEndAt(event.target.value)
                      event.currentTarget.setCustomValidity('')
                    }}
                    onInvalid={(event) => {
                      const input = event.currentTarget
                      input.setCustomValidity(
                        input.validity.valueMissing ? 'Tanggal berakhir wajib diisi.' : 'Tanggal berakhir tidak valid.',
                      )
                    }}
                    required
                  />
                </label>
                <button className={wsButtonPrimary} type="submit" disabled={saving}>{saving ? 'Membuat voucher...' : 'Buat voucher'}</button>
              </form>
            ) : (
              <p className={wsHintClass}>Buat event terlebih dahulu sebelum menambahkan voucher.</p>
            )}
          </section>}
        </>
      )}
    </>
  )
}
