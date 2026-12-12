import type { ReactNode } from 'react'
import { statusLabel } from '../features/workspace/workspace-api'

export function WorkspacePage({ children }: { children: ReactNode }) {
  return <div className="workspace-page">{children}</div>
}

export function WorkspaceHeading({
  eyebrow,
  title,
  description,
  aside,
}: {
  eyebrow: string
  title: string
  description: string
  aside?: ReactNode
}) {
  return (
    <header className="workspace-page-heading">
      <div>
        <span className="workspace-eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {aside}
    </header>
  )
}

export function StatusPill({ status }: { status: string }) {
  return (
    <span className={`workspace-status status-${status.toLowerCase()}`}>
      {statusLabel(status)}
    </span>
  )
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="workspace-toolbar">{children}</div>
}

export function Notice({ message, tone = 'success' }: { message: string; tone?: 'success' | 'error' }) {
  if (!message) return null
  return (
    <div
      className={`workspace-alert ${tone === 'error' ? 'workspace-alert-error' : 'workspace-alert-success'}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      {message}
    </div>
  )
}

export function DataState({
  loading,
  error,
  empty,
  emptyText,
  children,
}: {
  loading: boolean
  error: string
  empty?: boolean
  emptyText?: string
  children: ReactNode
}) {
  return (
    <>
      {loading && <p className="workspace-message" role="status">Memuat data...</p>}
      {error && <div className="workspace-alert workspace-alert-error" role="alert">{error}</div>}
      {!loading && !error && empty && <p className="workspace-empty">{emptyText ?? 'Belum ada data.'}</p>}
      {!loading && !error && !empty && children}
    </>
  )
}

export function DetailGrid({ children }: { children: ReactNode }) {
  return <div className="workspace-detail-grid">{children}</div>
}

export function DetailItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <span>{label}</span>
      <strong>{children}</strong>
    </div>
  )
}
