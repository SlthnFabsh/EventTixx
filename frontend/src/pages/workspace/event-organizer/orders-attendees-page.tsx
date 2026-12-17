import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { DataState, StatusPill, WorkspaceHeading, WorkspacePage } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { PageResult } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatCurrency, formatDate } from '../../../features/workspace/workspace-api'
import { cn } from '../../../lib/cn'
import type { ManagedEvent } from '../events/event-types'
import {
  emBtnPrimary,
  emBtnQuiet,
  emCardClass,
  emCardHeadClass,
  emFilterActionsClass,
  emFilterGrowClass,
  emFiltersClass,
  emPaginationClass,
  emTableClass,
  emTableWrapClass,
  emTabsActiveClass,
  emTabsClass,
} from './shared'

type ManagerOrder = {
  id: string
  orderCode: string
  buyerName: string
  buyerEmail: string
  totalAmount: number
  status: string
  createdAt: string
  event: { id: string; title: string; startAt: string }
  payments: { status: string; paymentType: string | null; grossAmount: number }[]
  _count: { tickets: number; attendees: number }
}

type Attendee = {
  id: string
  fullName: string
  dateOfBirth: string
  gender: string
  createdAt: string
  order: {
    orderCode: string
    status: string
    buyerEmail: string
    event: { id: string; title: string; startAt: string }
  }
  orderItem: { ticketCategory: { name: string } }
  ticket: { ticketCode: string; status: string } | null
}

export function ManagerOrdersAttendeesPage() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const initialMode = location.pathname.endsWith('/attendees') || searchParams.get('view') === 'attendees'
    ? 'attendees'
    : 'orders'
  const [mode, setMode] = useState<'orders' | 'attendees'>(initialMode)
  const [eventId, setEventId] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)

  const eventsQuery = useApiQuery<ManagedEvent[]>('/manage/events')
  const params = new URLSearchParams({ page: String(page), limit: '10' })
  if (eventId) params.set('eventId', eventId)
  if (query) params.set('q', query)
  if (mode === 'orders' && status) params.set('status', status)
  const ordersQuery = useApiQuery<PageResult<ManagerOrder>>(mode === 'orders' ? `/manage/events/orders?${params}` : null)
  const attendeesQuery = useApiQuery<PageResult<Attendee>>(mode === 'attendees' ? `/manage/events/attendees?${params}` : null)

  if (!hasPermission(user, 'order.view_event')) {
    return <Navigate to="/workspace" replace />
  }

  const activeQuery = mode === 'orders' ? ordersQuery : attendeesQuery
  const data = activeQuery.data
  const events = eventsQuery.data ?? []

  const changeMode = (nextMode: 'orders' | 'attendees') => {
    setMode(nextMode)
    setPage(1)
    setStatus('')
    setSearch('')
    setQuery('')
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set('view', nextMode)
    setSearchParams(nextParams, { replace: true })
  }

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setQuery(search.trim())
    setPage(1)
  }

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="PENJUALAN"
        title={mode === 'orders' ? 'Customer Orders' : 'Attendee List'}
        description={
          mode === 'orders'
            ? 'Daftar pemesanan tiket dari event milik organizer Anda.'
            : 'Daftar customer yang terdaftar sebagai pengunjung pada event Anda.'
        }
        aside={
          <div className={emTabsClass} role="tablist" aria-label="Tipe daftar">
            <button type="button" role="tab" aria-selected={mode === 'orders'} className={cn(mode === 'orders' && emTabsActiveClass)} onClick={() => changeMode('orders')}>
              Pemesanan
            </button>
            <button type="button" role="tab" aria-selected={mode === 'attendees'} className={cn(mode === 'attendees' && emTabsActiveClass)} onClick={() => changeMode('attendees')}>
              Attendee
            </button>
          </div>
        }
      />

      <section className={emCardClass}>
        <div className={emCardHeadClass}>
          <div>
            <h2>{mode === 'orders' ? 'Daftar pemesanan' : 'Daftar pengunjung'}</h2>
            <p>{data ? `${data.pagination.total} data ditemukan.` : 'Memuat data event Anda.'}</p>
          </div>
        </div>
        <form className={emFiltersClass} onSubmit={applyFilters}>
          <label>
            Event
            <select value={eventId} onChange={(event) => { setEventId(event.target.value); setPage(1) }}>
              <option value="">Semua event</option>
              {events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
            </select>
          </label>
          {mode === 'orders' && (
            <label>
              Status
              <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}>
                <option value="">Semua status</option>
                <option value="PAID">Lunas</option>
                <option value="PENDING">Menunggu</option>
                <option value="EXPIRED">Kedaluwarsa</option>
                <option value="FAILED">Gagal</option>
                <option value="CANCELLED">Dibatalkan</option>
                <option value="REFUNDED">Direfund</option>
              </select>
            </label>
          )}
          <label className={emFilterGrowClass}>
            Cari
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={mode === 'orders' ? 'Kode, nama, atau email' : 'Nama attendee'} />
          </label>
          <div className={emFilterActionsClass}>
            <button type="submit" className={emBtnPrimary}>Terapkan</button>
            {(eventId || status || query || search) && (
              <button type="button" className={emBtnQuiet} onClick={() => { setEventId(''); setStatus(''); setSearch(''); setQuery(''); setPage(1) }}>
                Reset
              </button>
            )}
          </div>
        </form>

        <DataState loading={activeQuery.loading} error={activeQuery.error} empty={!data || data.items.length === 0} emptyText="Belum ada data pada filter ini.">
          {mode === 'orders' ? (
            <div className={emTableWrapClass}>
              <table className={emTableClass}>
                <thead><tr><th>Order</th><th>Event</th><th>Pembeli</th><th>Tiket</th><th>Nominal</th><th>Status</th><th>Waktu</th></tr></thead>
                <tbody>
                  {(ordersQuery.data?.items ?? []).map((order) => (
                    <tr key={order.id}>
                      <td data-label="Order"><strong>{order.orderCode}</strong></td>
                      <td data-label="Event">{order.event.title}</td>
                      <td data-label="Pembeli"><strong>{order.buyerName}</strong><small>{order.buyerEmail}</small></td>
                      <td data-label="Tiket">{order._count.tickets} tiket</td>
                      <td data-label="Nominal">{formatCurrency(order.totalAmount)}</td>
                      <td data-label="Status"><StatusPill status={order.status} /></td>
                      <td data-label="Waktu">{formatDate(order.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={emTableWrapClass}>
              <table className={emTableClass}>
                <thead><tr><th>Nama</th><th>Event</th><th>Kategori</th><th>Order</th><th>Kode tiket</th><th>Status</th><th>Tanggal lahir</th></tr></thead>
                <tbody>
                  {(attendeesQuery.data?.items ?? []).map((attendee) => (
                    <tr key={attendee.id}>
                      <td data-label="Nama"><strong>{attendee.fullName}</strong><small>{attendee.gender}</small></td>
                      <td data-label="Event">{attendee.order.event.title}</td>
                      <td data-label="Kategori">{attendee.orderItem.ticketCategory.name}</td>
                      <td data-label="Order">{attendee.order.orderCode}</td>
                      <td data-label="Kode tiket">{attendee.ticket?.ticketCode ?? '-'}</td>
                      <td data-label="Status"><StatusPill status={attendee.ticket?.status ?? attendee.order.status} /></td>
                      <td data-label="Tanggal lahir">{attendee.dateOfBirth}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data && data.pagination.totalPages > 1 && (
            <div className={emPaginationClass}>
              <span>Halaman {data.pagination.page} dari {data.pagination.totalPages}</span>
              <div>
                <button type="button" className={emBtnQuiet} disabled={page <= 1} onClick={() => setPage(page - 1)}>Sebelumnya</button>
                <button type="button" className={emBtnQuiet} disabled={page >= data.pagination.totalPages} onClick={() => setPage(page + 1)}>Berikutnya</button>
              </div>
            </div>
          )}
        </DataState>
      </section>
    </WorkspacePage>
  )
}
