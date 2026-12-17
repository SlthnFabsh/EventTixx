import { useState, type FormEvent } from 'react'
import { apiClient, getErrorMessage } from '../../../api/client'
import { Modal } from '../../../components/modal'
import { getData } from '../../../features/workspace/workspace-api'
import type { EventStaff, GateOfficer, ManagedEvent } from './event-types'
import {
  eventsModalIntroClass,
  eventsStaffFormClass,
  eventsStaffListClass,
  eventsStaffRowClass,
  wsAlertError,
  wsAlertSuccess,
  wsButtonPrimary,
  wsDangerTextButton,
  wsEmpty,
  wsMessage,
} from './shared'

type GateOfficerModalProps = {
  event: ManagedEvent
  gateOfficers: GateOfficer[]
  onClose: () => void
  onChanged: () => void
}

export function GateOfficerModal({ event, gateOfficers, onClose, onChanged }: GateOfficerModalProps) {
  const [staff, setStaff] = useState<EventStaff[]>(event.staff ?? [])
  const [officerId, setOfficerId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const assignedIds = new Set(staff.map((assignment) => assignment.userId))
  const availableOfficers = gateOfficers.filter((officer) => !assignedIds.has(officer.id))

  const refreshStaff = async () => {
    const updated = await getData<ManagedEvent>(`/manage/events/${event.id}`)
    setStaff(updated.staff ?? [])
  }

  const assignOfficer = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault()
    setError('')
    setNotice('')
    if (!officerId) {
      setError('Pilih Gate Officer yang akan ditugaskan.')
      return
    }
    setBusy(true)
    try {
      await apiClient.post(`/manage/events/${event.id}/staff`, { userId: officerId })
      setOfficerId('')
      await refreshStaff()
      setNotice('Gate Officer berhasil ditugaskan ke event.')
      onChanged()
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  const unassignOfficer = async (userId: string) => {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await apiClient.delete(`/manage/events/${event.id}/staff/${userId}`)
      await refreshStaff()
      setNotice('Penugasan Gate Officer dicabut.')
      onChanged()
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal titleId="gate-officer-modal-title" title="Atur Gate Officer" onClose={onClose}>
      <div className={eventsModalIntroClass}>
        <strong>{event.title}</strong>
        <span>{event.venueName}, {event.city}</span>
      </div>

      {error && <div className={wsAlertError} role="alert">{error}</div>}
      {notice && <div className={wsAlertSuccess} role="status">{notice}</div>}

      <div className={eventsStaffListClass}>
        {staff.length === 0 && (
          <p className={wsEmpty}>Belum ada Gate Officer yang ditugaskan ke event ini.</p>
        )}
        {staff.map((assignment) => (
          <div className={eventsStaffRowClass} key={assignment.userId}>
            <div>
              <strong>{assignment.user.name}</strong>
              <small>
                {assignment.user.email}
                {assignment.user.status !== 'ACTIVE' ? ' · akun nonaktif' : ''}
              </small>
            </div>
            <button
              type="button"
              className={wsDangerTextButton}
              onClick={() => void unassignOfficer(assignment.userId)}
              disabled={busy}
            >
              Cabut
            </button>
          </div>
        ))}
      </div>

      {availableOfficers.length > 0 ? (
        <form className={eventsStaffFormClass} onSubmit={(formEvent) => void assignOfficer(formEvent)}>
          <label htmlFor="gate-officer-select">Gate Officer</label>
          <select
            id="gate-officer-select"
            value={officerId}
            onChange={(changeEvent) => setOfficerId(changeEvent.target.value)}
            disabled={busy}
          >
            <option value="">Pilih Gate Officer</option>
            {availableOfficers.map((officer) => (
              <option key={officer.id} value={officer.id}>
                {officer.name} ({officer.email})
              </option>
            ))}
          </select>
          <button type="submit" className={wsButtonPrimary} disabled={busy}>
            {busy ? 'Memproses...' : 'Tugaskan'}
          </button>
        </form>
      ) : (
        <p className={wsMessage}>
          {gateOfficers.length === 0
            ? 'Belum ada akun Gate Officer aktif. Minta Super Admin membuat akun staff dengan role Gate Officer.'
            : 'Semua akun Gate Officer aktif sudah ditugaskan ke event ini.'}
        </p>
      )}
    </Modal>
  )
}
