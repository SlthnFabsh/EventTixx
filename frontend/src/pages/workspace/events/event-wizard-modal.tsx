import { useCallback, useState, type FormEvent } from 'react'
import { getErrorMessage } from '../../../api/client'
import { Modal } from '../../../components/modal'
import { patchData, postData } from '../../../features/workspace/workspace-api'
import { CategoryStep } from './category-step'
import { canEditEventCategories, canEditEventSchedule, toDateTimeLocal, uploadPoster } from './event-types'
import type { ManagedEvent } from './event-types'
import { PosterField } from './poster-field'
import { VoucherStep } from './voucher-step'

type WizardMode = 'create' | 'edit'

type EventWizardModalProps = {
  mode: WizardMode
  event: ManagedEvent | null
  initialStep?: 1 | 2 | 3
  onClose: () => void
  onChanged: () => void
  onFinished: (message: string) => void
  onContinueActivation: (eventId: string) => void
  onPaymentRequired: (paymentId: string) => void
}

const stepItems = [
  { number: 1, label: 'Info event' },
  { number: 2, label: 'Kategori' },
  { number: 3, label: 'Voucher' },
] as const

export function EventWizardModal({
  mode,
  event,
  initialStep = 1,
  onClose,
  onChanged,
  onFinished,
  onContinueActivation,
  onPaymentRequired,
}: EventWizardModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(initialStep)
  const [eventId, setEventId] = useState(mode === 'edit' && event ? event.id : '')
  const [eventStatus, setEventStatus] = useState(mode === 'edit' && event ? event.status : 'DRAFT')
  const [eventStartAt, setEventStartAt] = useState(event?.startAt ?? '')
  const [title, setTitle] = useState(event?.title ?? '')
  const [venueName, setVenueName] = useState(event?.venueName ?? '')
  const [city, setCity] = useState(event?.city ?? '')
  const [venueAddress, setVenueAddress] = useState(event?.venueAddress ?? '')
  const [startAt, setStartAt] = useState(event ? toDateTimeLocal(event.startAt) : '')
  const [endAt, setEndAt] = useState(event?.endAt ? toDateTimeLocal(event.endAt) : '')
  const [description, setDescription] = useState(event?.description ?? '')
  const [gateAccountCount, setGateAccountCount] = useState(String(event?.gateAccountCount ?? 0))
  const [posterUrl, setPosterUrl] = useState<string | null>(event?.posterUrl ?? null)
  const [posterFile, setPosterFile] = useState<File | null>(null)
  const [posterRemoved, setPosterRemoved] = useState(false)
  const [stepError, setStepError] = useState('')
  const [saving, setSaving] = useState(false)
  const [categoryActiveCount, setCategoryActiveCount] = useState(0)
  const [categoryLoading, setCategoryLoading] = useState(true)

  const editableSchedule = canEditEventSchedule(eventStatus)
  const editableCategories = canEditEventCategories(eventStatus)
  const handleActiveCountChange = useCallback((count: number) => setCategoryActiveCount(count), [])
  const handleCategoryLoadingChange = useCallback((loading: boolean) => setCategoryLoading(loading), [])

  const modalTitle = mode === 'create'
    ? 'Buat konser'
    : initialStep === 3
      ? 'Kelola voucher event'
      : initialStep === 2
        ? 'Kelola kategori event'
        : 'Edit event'

  const finish = async () => {
    if (mode === 'create' && eventId) {
      onContinueActivation(eventId)
      return
    }
    onFinished('Perubahan event berhasil disimpan.')
  }

  const saveStepOne = async () => {
    setStepError('')
    const trimmedTitle = title.trim()
    const trimmedVenue = venueName.trim()
    const trimmedCity = city.trim()
    if (trimmedTitle.length < 3) return setStepError('Nama event minimal 3 karakter.')
    if (trimmedVenue.length < 2) return setStepError('Nama venue minimal 2 karakter.')
    if (trimmedCity.length < 2) return setStepError('Nama kota minimal 2 karakter.')
    const start = new Date(startAt)
    const end = new Date(endAt)
    if (editableSchedule) {
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return setStepError('Waktu mulai dan waktu selesai wajib diisi.')
      }
      if (end <= start) return setStepError('Waktu selesai harus setelah waktu mulai.')
    }
    const gateCount = Number(gateAccountCount)
    if (!Number.isInteger(gateCount) || gateCount < 0 || gateCount > 1000) {
      return setStepError('Jumlah akun Gate harus berupa angka antara 0 sampai 1.000.')
    }
    setSaving(true)
    try {
      let nextPosterUrl = posterUrl
      if (posterFile) {
        nextPosterUrl = await uploadPoster(posterFile)
      } else if (posterRemoved) {
        nextPosterUrl = null
      }
      const payload: Record<string, unknown> = {
        title: trimmedTitle,
        venueName: trimmedVenue,
        city: trimmedCity,
        venueAddress: venueAddress.trim() ? venueAddress.trim() : null,
        description: description.trim() ? description.trim() : null,
      }
      if (!event || !event.activation) payload.gateAccountCount = gateCount
      if (editableSchedule) {
        payload.startAt = start.toISOString()
        payload.endAt = end.toISOString()
      }
      if (posterFile || posterRemoved) {
        payload.posterUrl = nextPosterUrl
      }
      if (!eventId) {
        const created = await postData<ManagedEvent>('/manage/events', {
          ...payload,
          startAt: start.toISOString(),
          endAt: end.toISOString(),
        })
        setEventId(created.id)
        setEventStatus(created.status)
        setEventStartAt(created.startAt)
        setPosterUrl(created.posterUrl ?? null)
      } else {
        const updated = await patchData<ManagedEvent>(`/manage/events/${eventId}`, payload)
        setEventStatus(updated.status)
        setEventStartAt(updated.startAt)
        setPosterUrl(updated.posterUrl ?? null)
        if (event?.activation && gateCount !== event.gateAccountCount) {
          const change = await postData<{ requiresPayment: boolean; payment?: { id: string } }>(
            `/manage/events/${eventId}/activation/quota-changes`,
            { gateAccountCount: gateCount },
          )
          if (change.requiresPayment && change.payment) {
            onPaymentRequired(change.payment.id)
            return
          }
        }
      }
      setPosterFile(null)
      setPosterRemoved(false)
      onChanged()
      setStep(2)
    } catch (cause) {
      setStepError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const goToVouchers = () => {
    setStepError('')
    if (categoryActiveCount < 1) {
      setStepError(
        editableCategories
          ? 'Tambahkan minimal satu kategori tiket aktif untuk melanjutkan.'
          : 'Event ini belum memiliki kategori tiket aktif.',
      )
      return
    }
    setStep(3)
  }

  const goBack = () => {
    setStepError('')
    setStep((current) => (current === 3 ? 2 : 1))
  }

  const footer = (
    <div className="events-wizard-footer">
      <div>
        {step > 1 && (
          <button
            type="button"
            className="workspace-button workspace-button-secondary"
            onClick={goBack}
            disabled={saving}
          >
            Kembali
          </button>
        )}
      </div>
      <div className="events-wizard-footer-actions">
        <button
          type="button"
          className="workspace-button workspace-button-secondary"
          onClick={onClose}
          disabled={saving}
        >
          Batal
        </button>
        {step === 1 && (
          <button
            type="button"
            className="workspace-button workspace-button-primary"
            onClick={() => void saveStepOne()}
            disabled={saving}
          >
            {saving ? 'Menyimpan...' : 'Lanjut ke kategori'}
          </button>
        )}
        {step === 2 && (
          <button
            type="button"
            className="workspace-button workspace-button-primary"
            onClick={goToVouchers}
            disabled={saving || categoryLoading}
          >
            {categoryLoading ? 'Memuat kategori...' : 'Lanjut ke voucher'}
          </button>
        )}
        {step === 3 && (
          <button
            type="button"
            className="workspace-button workspace-button-primary"
            onClick={() => void finish()}
            disabled={saving}
          >
            {saving ? 'Menyimpan...' : mode === 'create' ? 'Lanjut ke pembayaran' : 'Selesai'}
          </button>
        )}
      </div>
    </div>
  )

  const handleStepOneSubmit = (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault()
    void saveStepOne()
  }

  return (
    <Modal titleId="event-wizard-title" title={modalTitle} onClose={onClose} size="wide" footer={footer}>
      <ol className="events-stepper" aria-label="Langkah pengelolaan event">
        {stepItems.map((item) => (
          <li
            key={item.number}
            className={`${step === item.number ? 'is-active' : ''}${step > item.number ? ' is-done' : ''}`}
            aria-current={step === item.number ? 'step' : undefined}
          >
            <span className="events-step-number">{item.number}</span>
            <span className="events-step-label">
              {item.label}
              {item.number === 3 && <small>Opsional</small>}
            </span>
          </li>
        ))}
      </ol>

      {stepError && (
        <div className="workspace-alert workspace-alert-error events-step-alert" role="alert">
          {stepError}
        </div>
      )}

      {step === 1 && (
        <form id="event-wizard-form" className="events-step-body" onSubmit={handleStepOneSubmit}>
          {event?.reviewNote && mode === 'edit' && (
            <div className="workspace-alert workspace-alert-warning" role="status">
              Catatan admin sebelumnya: {event.reviewNote}
            </div>
          )}
          <div className="events-form-grid">
            <label className="events-field-full">
              Nama event
              <input
                value={title}
                onChange={(changeEvent) => setTitle(changeEvent.target.value)}
                minLength={3}
                maxLength={200}
                required
                disabled={saving}
              />
            </label>
            <label>
              Jumlah akun Gate
              <input
                type="number"
                min={0}
                max={1000}
                step={1}
                value={gateAccountCount}
                onChange={(changeEvent) => setGateAccountCount(changeEvent.target.value)}
                disabled={
                  !['DRAFT', 'REJECTED'].includes(eventStatus) &&
                  !(event?.activation && !['PENDING_REVIEW', 'FINISHED', 'CANCELLED'].includes(eventStatus)) ||
                  saving
                }
                required
              />
              <small>Biaya aktivasi Gate tidak bergantung jumlah tiket. Akun Gate tambahan dapat dikenakan biaya.</small>
            </label>
            <label>
              Venue
              <input
                value={venueName}
                onChange={(changeEvent) => setVenueName(changeEvent.target.value)}
                minLength={2}
                maxLength={200}
                required
                disabled={saving}
              />
            </label>
            <label>
              Kota
              <input
                value={city}
                onChange={(changeEvent) => setCity(changeEvent.target.value)}
                minLength={2}
                maxLength={100}
                required
                disabled={saving}
              />
            </label>
            <label className="events-field-full">
              Alamat venue (opsional)
              <input
                value={venueAddress}
                onChange={(changeEvent) => setVenueAddress(changeEvent.target.value)}
                maxLength={500}
                disabled={saving}
              />
            </label>
            <label>
              Waktu mulai
              <input
                type="datetime-local"
                value={startAt}
                onChange={(changeEvent) => setStartAt(changeEvent.target.value)}
                required={editableSchedule}
                disabled={!editableSchedule || saving}
              />
            </label>
            <label>
              Waktu selesai
              <input
                type="datetime-local"
                value={endAt}
                onChange={(changeEvent) => setEndAt(changeEvent.target.value)}
                required={editableSchedule}
                disabled={!editableSchedule || saving}
              />
            </label>
            {!editableSchedule && (
              <p className="events-field-hint events-field-full">
                Jadwal event terkunci karena event sudah diajukan atau terbit. Informasi lain tetap dapat diubah.
              </p>
            )}
            <label className="events-field-full">
              Deskripsi
              <textarea
                value={description}
                onChange={(changeEvent) => setDescription(changeEvent.target.value)}
                maxLength={10000}
                rows={3}
                disabled={saving}
              />
            </label>
            <div className="events-field-full">
              <PosterField
                id="event-wizard-poster"
                existingUrl={posterUrl}
                file={posterFile}
                removed={posterRemoved}
                disabled={saving}
                onFileChange={(file) => {
                  setStepError('')
                  setPosterFile(file)
                }}
                onRemove={() => {
                  setStepError('')
                  setPosterFile(null)
                  setPosterRemoved(true)
                }}
                onError={setStepError}
              />
            </div>
          </div>
        </form>
      )}

      {step === 2 && eventId && (
        <CategoryStep
          eventId={eventId}
          eventStartAt={eventStartAt}
          editable={
            editableCategories ||
            Boolean(event?.activation) && !['PENDING_REVIEW', 'FINISHED', 'CANCELLED'].includes(eventStatus)
          }
          activated={Boolean(event?.activation)}
          onPaymentRequired={onPaymentRequired}
          onActiveCountChange={handleActiveCountChange}
          onLoadingChange={handleCategoryLoadingChange}
          onChanged={onChanged}
        />
      )}

      {step === 3 && eventId && (
        <>
          {mode === 'create' && (
            <div className="workspace-message" role="status">
              Event baru dapat diajukan untuk ditinjau setelah biaya aktivasi lunas. Event belum tampil di
              katalog dan belum dapat dijual sampai disetujui Super Admin.
            </div>
          )}
          <VoucherStep
            eventId={eventId}
            onChanged={onChanged}
            onSkip={() => void finish()}
          />
        </>
      )}
    </Modal>
  )
}
