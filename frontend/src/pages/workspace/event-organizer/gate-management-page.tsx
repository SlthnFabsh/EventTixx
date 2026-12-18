import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../../api/client'
import { StatusPill } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { postData, deleteData, formatDate } from '../../../features/workspace/workspace-api'
import { cn } from '../../../lib/cn'
import type { GateOfficer, ManagedEvent } from '../events/event-types'
import {
  eoAlertErrorClass,
  eoAlertSuccessClass,
  eoButtonPrimary,
  eoDangerTextButtonClass,
  eoFormFooterClass,
  eoFormGridClass,
  eoFormHintClass,
  eoFormInputClass,
  eoFormLabelClass,
  eoPageClass,
  eoPanelBodyClass,
  eoPanelClass,
  eoPanelDescClass,
  eoPanelHeadClass,
  eoPanelTitleClass,
} from './ui'
import {
  OrganizerEmptyState,
  OrganizerErrorState,
  OrganizerPageHeader,
  OrganizerPanelLoading,
} from './ui-components'

const gateListClass = 'grid gap-3'
const gateEventClass = 'grid gap-3 rounded-[10px] border bg-white p-4'
const gateEventHeadClass =
  'flex items-start justify-between gap-3 [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-stretch'
const gateEventInfoClass =
  'grid min-w-0 gap-[3px] [&_strong]:text-xs [&_strong]:font-semibold [&_strong]:text-brand-navy [&_strong]:[overflow-wrap:anywhere] [&_span]:text-[10px] [&_span]:text-subtle'
const gateOfficersClass = 'grid gap-2 border-t border-line-light pt-3'
const gateOfficerRowClass =
  'flex items-center justify-between gap-3 [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-stretch [&>span]:grid [&>span]:min-w-0 [&>span]:gap-[3px] [&_strong]:text-xs [&_strong]:font-semibold [&_strong]:text-brand-navy [&_small]:text-[10px] [&_small]:text-subtle [&_small]:[overflow-wrap:anywhere] [@media(max-width:680px)]:[&>button]:w-full'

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
  const queryError = eventsQuery.error || officersQuery.error
  const retryQueries = () => {
    eventsQuery.reload()
    officersQuery.reload()
  }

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
    <div className={eoPageClass}>
      <OrganizerPageHeader
        title="Manajemen Gate"
        description="Atur petugas gate hanya untuk event milik organizer Anda."
      />

      {notice && <div className={eoAlertSuccessClass} role="status">{notice}</div>}
      {error && <div className={eoAlertErrorClass} role="alert">{error}</div>}
      {queryError && <OrganizerErrorState message={queryError} onRetry={retryQueries} />}

      <section className={eoPanelClass}>
        <div className={eoPanelHeadClass}>
          <div>
            <h2 className={eoPanelTitleClass}>Tugaskan petugas</h2>
            <p className={eoPanelDescClass}>Penugasan menentukan event yang dapat dipindai petugas gate.</p>
          </div>
        </div>
        <form className={eoPanelBodyClass} onSubmit={assign}>
          <div className={eoFormGridClass}>
            <label className={eoFormLabelClass}>
              Event
              <select
                value={eventId}
                onChange={(event) => setEventId(event.target.value)}
                required
                className={eoFormInputClass}
              >
                <option value="">Pilih event</option>
                {events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
              </select>
            </label>
            <label className={eoFormLabelClass}>
              Gate Officer
              <select
                value={officerId}
                onChange={(event) => setOfficerId(event.target.value)}
                required
                className={eoFormInputClass}
              >
                <option value="">Pilih petugas</option>
                {officers.map((officer) => <option key={officer.id} value={officer.id}>{officer.name} ({officer.email})</option>)}
              </select>
            </label>
          </div>
          <div className={eoFormFooterClass}>
            <p className={eoFormHintClass}>Petugas hanya dapat memindai event yang ditugaskan kepadanya.</p>
            <button type="submit" className={eoButtonPrimary} disabled={saving || !eventId || !officerId}>
              {saving ? 'Memproses...' : 'Tugaskan'}
            </button>
          </div>
        </form>
      </section>

      <section className={eoPanelClass}>
        <div className={eoPanelHeadClass}>
          <div>
            <h2 className={eoPanelTitleClass}>Petugas per event</h2>
            <p className={eoPanelDescClass}>Petugas aktif dan jadwal event terkait.</p>
          </div>
        </div>
        {eventsQuery.loading && !eventsQuery.data ? (
          <OrganizerPanelLoading message="Memuat daftar event..." />
        ) : events.length === 0 ? (
          <OrganizerEmptyState
            title={eventsQuery.error ? 'Daftar event belum dapat dimuat' : 'Belum ada event organizer'}
            description={eventsQuery.error ? 'Periksa koneksi lalu muat ulang halaman.' : 'Buat event terlebih dahulu untuk menugaskan gate officer.'}
          />
        ) : (
          <div className={eoPanelBodyClass}>
            <div className={gateListClass}>
              {events.map((event) => (
                <article
                  key={event.id}
                  className={cn(
                    gateEventClass,
                    selectedEvent?.id === event.id ? 'border-[#8fb3ca] bg-[#fbfdff]' : 'border-line-light',
                  )}
                >
                  <div className={gateEventHeadClass}>
                    <div className={gateEventInfoClass}>
                      <strong>{event.title}</strong>
                      <span>{event.venueName}, {event.city}</span>
                    </div>
                    <StatusPill status={event.status} className="justify-self-start" />
                  </div>
                  <time className="text-[10px] text-subtle" dateTime={event.startAt}>{formatDate(event.startAt)}</time>
                  <div className={gateOfficersClass}>
                    {event.staff.length > 0 ? event.staff.map((staff) => (
                      <div key={staff.userId} className={gateOfficerRowClass}>
                        <span>
                          <strong>{staff.user.name}</strong>
                          <small>{staff.user.email}</small>
                        </span>
                        <button
                          type="button"
                          className={eoDangerTextButtonClass}
                          disabled={saving}
                          onClick={() => void remove(event, staff.userId)}
                        >
                          Cabut
                        </button>
                      </div>
                    )) : (
                      <p className="m-0 py-2 text-[11px] text-subtle">Belum ada gate officer ditugaskan.</p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
