import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../../api/client'
import { DataState, Notice, StatusPill, WorkspaceHeading, WorkspacePage } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { postData, deleteData, formatDate } from '../../../features/workspace/workspace-api'
import { cn } from '../../../lib/cn'
import type { GateOfficer, ManagedEvent } from '../events/event-types'
import {
  emBtnDanger,
  emBtnPrimary,
  emCardClass,
  emCardHeadClass,
  emEmptyClass,
  emFormGridClass,
  emGateEventClass,
  emGateListClass,
  emGateOfficersClass,
} from './shared'

export function ManagerGateManagementPage() {
  const { user } = useAuth()
  const eventsQuery = useApiQuery<ManagedEvent[]>('/manage/events')
  const officersQuery = useApiQuery<GateOfficer[]>('/manage/gate-officers')
  const [eventId, setEventId] = useState('')
  const [officerId, setOfficerId] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  if (!hasPermission(user, 'event.update')) {
    return <Navigate to="/workspace" replace />
  }

  const events = eventsQuery.data ?? []
  const officers = officersQuery.data ?? []
  const selectedEvent = events.find((event) => event.id === eventId)

  const assign = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault()
    if (!eventId || !officerId) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await postData(`/manage/events/${eventId}/staff`, { userId: officerId })
      setNotice('Gate officer berhasil ditugaskan.')
      setOfficerId('')
      eventsQuery.reload()
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (event: ManagedEvent, officerUserId: string) => {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await deleteData(`/manage/events/${event.id}/staff/${officerUserId}`)
      setNotice('Penugasan gate officer dicabut.')
      eventsQuery.reload()
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="OPERASIONAL"
        title="Gate Management"
        description="Atur petugas gate hanya untuk event milik organizer Anda."
      />

      <Notice message={notice} />
      <Notice message={error} tone="error" />

      <section className={emCardClass}>
        <div className={emCardHeadClass}>
          <div>
            <h2>Tugaskan petugas</h2>
            <p>Penugasan menentukan event yang dapat dipindai petugas gate.</p>
          </div>
        </div>
        <form className={emFormGridClass} onSubmit={assign}>
          <label>
            Event
            <select value={eventId} onChange={(event) => setEventId(event.target.value)} required>
              <option value="">Pilih event</option>
              {events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
            </select>
          </label>
          <label>
            Gate Officer
            <select value={officerId} onChange={(event) => setOfficerId(event.target.value)} required>
              <option value="">Pilih petugas</option>
              {officers.map((officer) => <option key={officer.id} value={officer.id}>{officer.name} ({officer.email})</option>)}
            </select>
          </label>
          <button type="submit" className={emBtnPrimary} disabled={saving || !eventId || !officerId}>
            {saving ? 'Memproses...' : 'Tugaskan'}
          </button>
        </form>
      </section>

      <section className={emCardClass}>
        <div className={emCardHeadClass}>
          <div>
            <h2>Petugas per event</h2>
            <p>Petugas aktif dan jadwal event terkait.</p>
          </div>
        </div>
        <DataState loading={eventsQuery.loading} error={eventsQuery.error} empty={events.length === 0} emptyText="Belum ada event organizer.">
          <div className={emGateListClass}>
            {events.map((event) => (
              <article
                key={event.id}
                className={cn(
                  'grid gap-[10px] rounded-[8px] border p-[14px]',
                  selectedEvent?.id === event.id ? 'border-[#8fb3ca] bg-[#fbfdff]' : 'border-line-light',
                )}
              >
                <div className={emGateEventClass}>
                  <div>
                    <strong>{event.title}</strong>
                    <span>{event.venueName}, {event.city}</span>
                  </div>
                  <StatusPill status={event.status} />
                </div>
                <time className="text-[10px] text-subtle">{formatDate(event.startAt)}</time>
                <div className={emGateOfficersClass}>
                  {event.staff.length > 0 ? event.staff.map((staff) => (
                    <div key={staff.userId}>
                      <span><strong>{staff.user.name}</strong><small>{staff.user.email}</small></span>
                      <button type="button" className={emBtnDanger} disabled={saving} onClick={() => void remove(event, staff.userId)}>
                        Cabut
                      </button>
                    </div>
                  )) : <p className={emEmptyClass}>Belum ada gate officer ditugaskan.</p>}
                </div>
              </article>
            ))}
          </div>
        </DataState>
      </section>
    </WorkspacePage>
  )
}
