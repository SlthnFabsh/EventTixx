import { useState, type FormEvent } from 'react'
import { apiClient, getErrorMessage, type ApiResponse } from '../../../api/client'
import { cn } from '../../../lib/cn'
import { wsAlertError, wsButtonPrimary, wsMessage } from '../events/shared'
import {
  formatDate,
  type GateEvent,
  type GateStats,
  type ScanResult,
  wsEmptyPanelClass,
  wsEventChoiceClass,
  wsEventChoiceSelectedClass,
  wsGateLayoutClass,
  wsGateStatsClass,
  wsHeadingClass,
  wsHeadingTextClass,
  wsHeadingTitleClass,
  wsListClass,
  wsPanelClass,
  wsScanFormClass,
  wsScanPanelClass,
  wsScanResultClass,
  wsScanResultErrorClass,
  wsScanResultValidClass,
  wsSectionHeadingClass,
} from './shared'

type GateWorkspaceProps = {
  events: GateEvent[]
  selectedEventId: string
  setSelectedEventId: (id: string) => void
  stats: GateStats | null
  setGateStats: (stats: GateStats | null) => void
  scanResult: ScanResult | null
  setScanResult: (result: ScanResult | null) => void
  loading: boolean
  error: string
  onReload: () => void
}

export function GateWorkspace({
  events,
  selectedEventId,
  setSelectedEventId,
  stats,
  setGateStats,
  scanResult,
  setScanResult,
  loading,
  error,
  onReload,
}: GateWorkspaceProps) {
  const [ticketCode, setTicketCode] = useState('')
  const [scanning, setScanning] = useState(false)
  const [scanError, setScanError] = useState('')

  const submitScan = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedEventId) return
    setScanning(true)
    setScanError('')
    setScanResult(null)
    try {
      const response = await apiClient.post<ApiResponse<ScanResult>>('/gate/scan-manual', {
        eventId: selectedEventId,
        ticketCode: ticketCode.trim().toUpperCase(),
      })
      setScanResult(response.data.data)
      setTicketCode('')
      onReload()
    } catch (cause) {
      setScanError(getErrorMessage(cause))
    } finally {
      setScanning(false)
    }
  }

  const resultLabels: Record<ScanResult['result'], string> = {
    VALID: 'Tiket valid. Pemegang dapat masuk.',
    ALREADY_USED: 'Tiket sudah pernah digunakan.',
    INVALID: 'Kode tiket tidak ditemukan.',
    WRONG_EVENT: 'Tiket ini bukan untuk event yang dipilih.',
    CANCELLED: 'Tiket telah dibatalkan.',
  }

  return (
    <>
      <header className={wsHeadingClass} id="overview">
        <div>
          <span>VALIDASI MASUK</span>
          <h1 className={wsHeadingTitleClass}>Pemeriksaan tiket</h1>
          <p className={wsHeadingTextClass}>Hanya event yang ditugaskan kepada akun Gate Officer ini yang dapat diperiksa.</p>
        </div>
      </header>
      {loading && <p className={wsMessage} role="status">Memuat event penugasan...</p>}
      {error && <div className={wsAlertError} role="alert">{error}</div>}
      {scanError && <div className={wsAlertError} role="alert">{scanError}</div>}
      {!loading && events.length === 0 && (
        <div className={wsEmptyPanelClass}>
          <h2>Belum ada event yang ditugaskan</h2>
          <p>Minta Event Organizer menambahkan akun ini ke event yang akan dijaga.</p>
        </div>
      )}
      {events.length > 0 && (
        <section className={wsGateLayoutClass} id="gate">
          <div className={wsPanelClass}>
            <div className={wsSectionHeadingClass}>
              <div><span>PENUGASAN</span><h2>Pilih event</h2></div>
            </div>
            <div className={wsListClass}>
              {events.map((event) => (
                <button
                  key={event.id}
                  type="button"
                  className={cn(wsEventChoiceClass, selectedEventId === event.id && wsEventChoiceSelectedClass)}
                  onClick={() => {
                    setSelectedEventId(event.id)
                    setGateStats(null)
                    setScanResult(null)
                  }}
                >
                  <strong>{event.title}</strong>
                  <span>{event.venueName} · {formatDate(event.startAt)}</span>
                  <small>{event.status}</small>
                </button>
              ))}
            </div>
            {stats && (
              <div className={wsGateStatsClass}>
                <div><span>Sudah masuk</span><strong>{stats.checkedIn}</strong></div>
                <div><span>Sisa tiket</span><strong>{stats.remaining}</strong></div>
                <div><span>Total valid</span><strong>{stats.totalTickets}</strong></div>
              </div>
            )}
          </div>
          <div className={wsScanPanelClass}>
            <span>INPUT MANUAL</span>
            <h2>Periksa kode tiket</h2>
            <p>Gunakan kode tiket jika QR tidak dapat dipindai.</p>
            <form className={wsScanFormClass} onSubmit={submitScan}>
              <label htmlFor="gate-ticket-code">Kode tiket</label>
              <input
                id="gate-ticket-code"
                autoComplete="off"
                value={ticketCode}
                onChange={(event) => setTicketCode(event.target.value.toUpperCase())}
                placeholder="ETX-XXXXXXXX"
                pattern="ETX-[A-Z0-9]{8}"
                maxLength={12}
                required
              />
              <button className={wsButtonPrimary} type="submit" disabled={scanning || !selectedEventId}>
                {scanning ? 'Memeriksa...' : 'Validasi tiket'}
              </button>
            </form>
            {scanResult && (
              <div
                className={cn(
                  wsScanResultClass,
                  scanResult.result === 'VALID' ? wsScanResultValidClass : wsScanResultErrorClass,
                )}
                role="status"
                aria-live="polite"
              >
                <strong>{resultLabels[scanResult.result]}</strong>
                {scanResult.ticketCode && <span>{scanResult.ticketCode} · {scanResult.categoryName}</span>}
                {scanResult.holderName && <span>Atas nama {scanResult.holderName}</span>}
                {scanResult.usedAt && <span>Digunakan {formatDate(scanResult.usedAt)}{scanResult.previousOfficer ? ` oleh ${scanResult.previousOfficer}` : ''}</span>}
              </div>
            )}
          </div>
        </section>
      )}
    </>
  )
}
