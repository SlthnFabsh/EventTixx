import { Fragment, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { DataState, WorkspaceHeading, WorkspacePage } from '../../../components/workspace-ui'
import { useAuth } from '../../../features/auth/auth-hook'
import { hasPermission } from '../../../features/auth/auth-session'
import type { AdminAuditLog, AdminUser, PageResult } from '../../../features/workspace/types'
import { useApiQuery } from '../../../features/workspace/use-api-query'
import { formatDate } from '../../../features/workspace/workspace-api'
import {
  roleLabels,
  SaCard,
  SaCardHead,
  SaField,
  SaFilters,
  SaPagination,
  saButtonPrimary,
  saButtonQuiet,
  saCellStrongClass,
  saFilterActionsClass,
  saTableClass,
  saTableLinkClass,
  saTableWrapClass,
} from './shared'

const formatMetadata = (metadata: unknown) => {
  if (metadata === null || metadata === undefined) return ''
  try {
    return JSON.stringify(metadata, null, 2)
  } catch {
    return String(metadata)
  }
}

const emptyFilters = { action: '', entity: '', actorId: '', from: '', to: '' }

export function SuperAdminAuditLogsPage() {
  const { user } = useAuth()
  const canViewUsers = hasPermission(user, 'user.manage')
  const [action, setAction] = useState('')
  const [entity, setEntity] = useState('')
  const [actorId, setActorId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [applied, setApplied] = useState(emptyFilters)
  const [page, setPage] = useState(1)
  const [expandedId, setExpandedId] = useState('')

  const params = new URLSearchParams({ page: String(page), limit: '10' })
  if (applied.action) params.set('action', applied.action)
  if (applied.entity) params.set('entity', applied.entity)
  if (applied.actorId) params.set('actorId', applied.actorId)
  if (applied.from) params.set('from', applied.from)
  if (applied.to) params.set('to', applied.to)
  const listQuery = useApiQuery<PageResult<AdminAuditLog>>(`/admin/audit-logs?${params.toString()}`)
  const actorsQuery = useApiQuery<PageResult<AdminUser>>(
    canViewUsers ? '/admin/users?page=1&limit=100' : null,
  )

  if (!hasPermission(user, 'audit_log.view')) {
    return <Navigate to="/workspace" replace />
  }

  const list = listQuery.data
  const logs = list?.items ?? []
  const actors = actorsQuery.data?.items ?? []
  const hasActiveFilters = Boolean(applied.action || applied.entity || applied.actorId || applied.from || applied.to)

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setApplied({ action: action.trim(), entity: entity.trim(), actorId, from, to })
    setPage(1)
    setExpandedId('')
  }

  const resetFilters = () => {
    setAction('')
    setEntity('')
    setActorId('')
    setFrom('')
    setTo('')
    setApplied(emptyFilters)
    setPage(1)
    setExpandedId('')
  }

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="JEJAK AKTIVITAS"
        title="Audit Logs"
        description="Pantau aktivitas seluruh pengguna, termasuk perubahan data, persetujuan, dan tindakan admin."
      />

      <SaCard>
        <SaCardHead
          title="Riwayat aktivitas"
          description={
            list
              ? `${list.pagination.total.toLocaleString('id-ID')} catatan audit sesuai filter.`
              : 'Semua catatan audit sistem.'
          }
        />
        <SaFilters onSubmit={applyFilters} label="Filter audit logs">
          <SaField label="Aksi">
            <input
              value={action}
              onChange={(event) => setAction(event.target.value)}
              placeholder="mis. LOGIN, EVENT_APPROVED"
              maxLength={100}
            />
          </SaField>
          <SaField label="Entitas">
            <input
              value={entity}
              onChange={(event) => setEntity(event.target.value)}
              placeholder="mis. event, user, order"
              maxLength={100}
            />
          </SaField>
          {canViewUsers && (
            <SaField label="Aktor">
              <select value={actorId} onChange={(event) => setActorId(event.target.value)}>
                <option value="">Semua aktor</option>
                {actors.map((actor) => (
                  <option key={actor.id} value={actor.id}>
                    {actor.name} ({roleLabels[actor.role] ?? actor.role})
                  </option>
                ))}
              </select>
            </SaField>
          )}
          <SaField label="Dari tanggal">
            <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </SaField>
          <SaField label="Sampai tanggal">
            <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </SaField>
          <div className={saFilterActionsClass}>
            <button type="submit" className={saButtonPrimary}>
              Terapkan
            </button>
            {hasActiveFilters && (
              <button type="button" className={saButtonQuiet} onClick={resetFilters}>
                Reset
              </button>
            )}
          </div>
        </SaFilters>

        <DataState
          loading={listQuery.loading}
          error={listQuery.error}
          empty={logs.length === 0}
          emptyText="Tidak ada audit log pada filter ini."
        >
          <div className={saTableWrapClass}>
            <table className={saTableClass}>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Aktor</th>
                  <th>Aksi</th>
                  <th>Entitas</th>
                  <th>Entity ID</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => {
                  const expanded = expandedId === log.id
                  const metadata = formatMetadata(log.metadata)
                  return (
                    <Fragment key={log.id}>
                      <tr>
                        <td data-label="Waktu">{formatDate(log.createdAt)}</td>
                        <td data-label="Aktor">
                          {log.actor ? (
                            <>
                              <strong className={saCellStrongClass}>{log.actor.name}</strong>
                              <small>{log.actor.email}</small>
                            </>
                          ) : (
                            'Sistem'
                          )}
                        </td>
                        <td data-label="Aksi">
                          <strong className={saCellStrongClass}>{log.action}</strong>
                        </td>
                        <td data-label="Entitas">{log.entity}</td>
                        <td data-label="Entity ID">
                          {log.entityId ? <code>{log.entityId}</code> : '-'}
                        </td>
                        <td data-label="Detail">
                          <button
                            type="button"
                            className={saTableLinkClass}
                            aria-expanded={expanded}
                            aria-controls={`audit-detail-${log.id}`}
                            onClick={() => setExpandedId(expanded ? '' : log.id)}
                          >
                            {expanded ? 'Tutup' : 'Lihat metadata'}
                          </button>
                        </td>
                      </tr>
                      {expanded && (
                        <tr>
                          <td colSpan={6} id={`audit-detail-${log.id}`}>
                            <div>
                              <div>
                                <span>Entity ID</span>
                                <code>{log.entityId ?? '-'}</code>
                              </div>
                              <div>
                                <span>Metadata</span>
                                {metadata ? (
                                  <pre>{metadata}</pre>
                                ) : (
                                  <p>Tidak ada metadata untuk aktivitas ini.</p>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </DataState>

        {logs.length > 0 && list && (
          <SaPagination
            page={list.pagination.page}
            totalPages={list.pagination.totalPages}
            total={list.pagination.total}
            onPage={(nextPage) => {
              setPage(nextPage)
              setExpandedId('')
            }}
          />
        )}
      </SaCard>
    </WorkspacePage>
  )
}
